# Implementation Plan: Incoming Call Handling

**Branch**: `010-incoming-call-handling` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/010-incoming-call-handling/spec.md`

## Summary

Port the legacy cross-platform incoming-call bridge (`src/services/incomingCallService.ts` +
`src/services/backgroundCallHandler.ts` + the PushKit/CallKit wiring in `ios/KiddiHub/AppDelegate.swift`)
onto the V2 stack with the same platform split: **iOS** uses PushKit VoIP push → CallKit
(react-native-callkeep) for background/killed calls; **Android** uses an FCM data message → a Notifee
full-screen `CALL` notification (deliberately NOT the Telecom/ConnectionService path, so LiveKit keeps
audio routing). In the foreground, both platforms show a single in-app prompt.

The migration keeps `services/incomingCallService.ts` and `services/backgroundCallHandler.ts` as
framework-agnostic singletons (Constitution III) but removes all Redux coupling: every
`store.dispatch(...)`/`store.getState().call` becomes `useCallStore.getState()/setState()`; the
voip-token POST and accept call go through `api/voip.ts` + `api/call.ts` (axios `notiClient`) instead
of RTK Query `userApiSlice`/`fetch(NOTI_URL)`; the in-app prompt and navigation use the global
`router` (Constitution II). The background handler is registered at module scope via the existing
side-effect import `import '@/services/backgroundCallHandler';` at the top of `app/_layout.tsx`
(the V2 replacement for `index.js`). Cold-start replay (`readAndClearPendingCalls()` /
`readAndClearAcceptIntent()` → `setLocalActor` → `tryProcessPendingAccept`) moves from the legacy
`AppNavigator` useEffect into the already-scaffolded `hooks/useCallBootstrap.ts`, which the root
layout mounts. The native side is delivered entirely through config plugins (Constitution V): the
community `@config-plugins/react-native-callkeep` (iOS-only guarded), the local `plugins/withVoipPush`
(completes the AppDelegate PushKit hooks), and Notifee's channels — `expo prebuild` generates
`ios/`/`android/`, so there is no `react-native.config.js` and the iOS-only native-module guard moves
into JS + the plugin.

## Technical Context

**Language/Version**: TypeScript (strict mode; `any` only with inline justification), React 19,
React Native 0.81.x, Expo SDK 54, New Architecture ON.

**Primary Dependencies**: `react-native-voip-push-notification` (PushKit, iOS), `react-native-callkeep`
(CallKit, iOS only), `@notifee/react-native` (Android full-screen CALL notification + background event
handler), `@react-native-firebase/messaging` (FCM data message + `setBackgroundMessageHandler`,
Android), `expo-router` global `router` (navigate to `app/call/[callId].tsx`), `zustand` + `immer`
(`store/call.store.ts`), `axios` (`api/noti-client.ts` for `api/call.ts` + `api/voip.ts`), platform
storage (`lib/storage.ts`) for pending-call / accept-intent persistence. `@tanstack/react-query` is
used only indirectly (the cold-start hook reads the cached user profile via `useUserProfile`). LiveKit
itself is owned by `services/callService` (spec 009), not this feature.

**Storage**: No server cache here. Two small persisted client keys via `lib/storage.ts`:
`pendingIncomingCalls` (array, written by the headless Android FCM handler) and `pendingAcceptIntent`
(callId, written when the user answers before the actor/connection is ready). Both are read-and-clear
on launch. The `call.store` itself is NOT persisted.

**Testing**: Manual acceptance on real devices is mandatory (push/CallKit/Notifee cannot run in
simulators or Expo Go) against the spec's acceptance scenarios in all three app states; unit tests for
the de-dup logic, the UUID↔callId map, and the cold-start replay sequencing with the singleton's I/O
mocked.

**Target Platform**: iOS + Android only (no web). Custom dev-client / EAS builds only — never Expo Go.
iOS deployment target 15.1 (from `expo-build-properties`); Android `minSdkVersion` 24.

**Project Type**: Mobile app (Expo Router) with a remote REST/realtime call backend
(`noti.kiddihub.site`) plus APNs VoIP (iOS) and FCM (Android) as out-of-band channels.

**Performance Goals**: Single alert per call in 100% of runs (SC-001); answer→two-way audio < 5 s
(SC-002); decline/cancel cleanup < 2 s (SC-005). On iOS, `reportNewIncomingCall` MUST be called
synchronously inside the PushKit delegate callback (iOS 13+ terminates the app and can revoke the VoIP
entitlement otherwise) — this is a hard native-timing constraint owned by the config plugin.

**Constraints**: Singletons stay React-free and store-library-agnostic in their signatures
(Constitution III) so they run in headless/background JS where no component tree exists. Android MUST
NOT register a Telecom `ConnectionService` (the reason the legacy app guards `RNCallKeep` to iOS).
De-dup is required because socket `call:incoming` and the VoIP/FCM push can arrive together.

**Scale/Scope**: Two singletons (incomingCallService, backgroundCallHandler), one bootstrap hook, two
api modules (`api/call.ts` reused + new `api/voip.ts`), the `call.store`, one local config plugin
completion (`plugins/withVoipPush`), Notifee channel setup, and `app.config.ts` plugin/permission/
entitlement edits. One user-facing route already exists (`app/call/[callId].tsx`); the in-app prompt
is a lightweight UI surface.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. The call state machine is
  ephemeral client/session state and lives ONLY in `store/call.store.ts` (Zustand+immer, not
  persisted). There is no server list to cache here; the user's identity used as the local actor is
  read from the existing React Query profile (`useUserProfile`) in `useCallBootstrap`, not duplicated
  into the store. Pending-call / accept-intent are device-local bridging records (storage), not server
  state.
- **II. File-Based Routing via Expo Router** — PASS. On answer, the singleton navigates to the
  existing route `app/call/[callId].tsx` via the global `router` from `expo-router`; no navigator
  tree, no stored navigation ref (the legacy `getNavigation()`/`CommonActions` pattern in
  `BackgroundNotificationManager.ts` is dropped). The `callId` route param is validated with zod.
- **III. Framework-Agnostic Singletons for Side-Effectful Subsystems** — PASS. `incomingCallService`
  and `backgroundCallHandler` are plain singletons with no React and no store-library types in their
  signatures; they read/write `useCallStore.getState()/setState()` and call `router` internally. This
  is exactly what lets `registerBackgroundCallHandler()` run at module scope (headless) on a killed
  app.
- **IV. Validated Config & Typed Boundaries** — PASS. The VoIP-token POST and accept/reject calls go
  through `api/voip.ts` + `api/call.ts` on the axios `notiClient`, whose base URL comes from
  `lib/env.ts` (`env.notiUrl`) — replacing the legacy `fetch(\`${NOTI_URL}/voip/token\`)` and the
  `@env` import. Push/notification payloads are parsed/validated with zod at the boundary before
  entering the store. No `process.env` or hard-coded URLs outside `lib/env.ts`.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS. CallKeep, WebRTC, VoIP push,
  Firebase, and Notifee are all declared in `app.config.ts` plugins; `ios/`/`android/` are generated
  by `expo prebuild` and git-ignored. The iOS-vs-Android divergence (CallKit vs Notifee) is guarded
  explicitly in JS (`Platform.OS` lazy-require of `react-native-callkeep`) and documented here and in
  `research.md`. The app never targets Expo Go.

No violations. Complexity Tracking table omitted (nothing to justify).

## Project Structure

### Documentation (this feature)

```text
specs/010-incoming-call-handling/
├── plan.md          # This file
├── spec.md          # WHAT/WHY (technology-agnostic)
└── research.md      # Phase 0: dev-client/prebuild, VoIP plugin design, CallKeep guard,
                     #          killed-state cold-start replay, app-state↔push interplay
```

### Source Code (repository root)

```text
app/
├── _layout.tsx                 # EDIT: keep `import '@/services/backgroundCallHandler';` at module
│                               #   scope (replaces legacy index.js); mounts useCallBootstrap()
└── call/
    └── [callId].tsx            # EXISTING: in-call screen navigated to on answer (zod-validated param)

hooks/
└── useCallBootstrap.ts         # EDIT (scaffolded): cold-start replay — readAndClearPendingCalls()
                                #   + readAndClearAcceptIntent() → setLocalActor → tryProcessPendingAccept

services/
├── incomingCallService.ts      # EDIT (scaffolded stub): full bridge, de-Reduxed singleton
│                               #   - iOS: PushKit + CallKeep (lazy require, iOS-only guard)
│                               #   - Android: Notifee foreground events + in-app prompt
│                               #   - de-dup, UUID↔callId map, setLocalActor, voip-token flush
├── backgroundCallHandler.ts    # EDIT (scaffolded stub): registerBackgroundCallHandler()
│                               #   - FCM setBackgroundMessageHandler → persist + display Notifee
│                               #   - notifee.onBackgroundEvent → cancel + persist accept/reject intent
├── callService.ts              # USE: registerIncomingCall / acceptIncomingCall / endCall (spec 009)
└── socketService.ts            # USE: setIncomingCallCallback / setCallCancelledCallback,
                                #   reportAppState (spec 008) — foreground signal + cancel

store/
└── call.store.ts               # USE: setIncoming / setConnecting / resetCall (already scaffolded)

api/
├── call.ts                     # USE: acceptCall / rejectCall / endCall (notiClient)
├── voip.ts                     # NEW: registerVoipToken({ userId, voipToken, bundleId, deviceId,
│                               #   environment }) — replaces legacy fetch(NOTI_URL + '/voip/token')
├── noti-client.ts              # USE: axios client (base = env.notiUrl, auth header)
└── endpoints.ts                # USE: endpoints.voip.token, endpoints.call.* (already present)

lib/
├── storage.ts                  # USE: persist/read pendingIncomingCalls + pendingAcceptIntent
└── env.ts                      # USE: env.notiUrl (no @env, no NOTI_URL literal)

plugins/
└── withVoipPush.js             # EDIT (scaffolded stub): complete withAppDelegate + entitlements
                                #   (PKPushRegistry + RNVoipPushNotification + RNCallKeep wiring)

app.config.ts                   # EDIT: confirm plugins (callkeep iOS-guard, withVoipPush, notifee,
                                #   firebase), UIBackgroundModes [voip, remote-notification, audio],
                                #   aps-environment entitlement, Android USE_FULL_SCREEN_INTENT +
                                #   FOREGROUND_SERVICE_PHONE_CALL + POST_NOTIFICATIONS
```

**Structure Decision**: Mobile-app Expo Router layout. This feature is overwhelmingly singleton +
native-plumbing, not screens: the only route is the already-existing `app/call/[callId].tsx`. The work
concentrates in `services/`, `hooks/useCallBootstrap.ts`, `api/voip.ts`, `plugins/withVoipPush.js`, and
`app.config.ts`. All listed paths are real, scaffolded directories in kiddihub-v2.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `index.js` → `registerBackgroundCallHandler()` at process load | `import '@/services/backgroundCallHandler';` at top of `app/_layout.tsx` (module scope) | Side-effect import; must precede React mount so killed-app FCM/notifee handlers exist. |
| `store.dispatch(resetCall())`, `store.getState().call` | `useCallStore.getState().resetCall()` / `.getState()` | Drops Redux; `call.store` already has `setIncoming/setConnecting/resetCall`. |
| `store.dispatch(userApiSlice.endpoints.getUserProfile.initiate())` for `profileId` | `useCallBootstrap` reads `useUserProfile()` (React Query) and passes the profile id into `setLocalActor` | Server identity stays in React Query (Principle I), not re-fetched inside the singleton. |
| `fetch(\`${NOTI_URL}/voip/token\`, ...)` with `@env` NOTI_URL | `api/voip.ts → registerVoipToken(...)` on `notiClient` (base = `env.notiUrl`) | Principle IV: validated env + typed boundary. |
| `RNCallKeep` static-guarded by `react-native.config.js` autolink-disable on Android + lazy `require` | Lazy `require('react-native-callkeep')` guarded by `Platform.OS === 'ios'` in JS + `@config-plugins/react-native-callkeep` iOS-only in `app.config.ts` | `react-native.config.js` is gone after prebuild; the guard moves to JS + plugin (see research.md (c)). |
| `AppDelegate.swift` PushKit + `reportNewIncomingCall` (sync) + foreground `endCall(reason:4)` | `plugins/withVoipPush.js` (`withAppDelegate` + `withInfoPlist` + entitlements) regenerates the same AppDelegate hooks on prebuild | research.md (b). |
| `displayAndroidCallNotification` (channel `calls`, CALL category, full-screen, answer/reject actions) | Same, in `services/incomingCallService.ts`; channel created via Notifee at startup (ported from `BackgroundNotificationManager.createNotificationChannel`) | Notifee plugin in `app.config.ts`. |
| `getNavigation()` + `CommonActions.navigate(...)` (BackgroundNotificationManager) | global `router.push('/call/[callId]')` from `expo-router` | Principle II; no nav ref. |
| `socketService.setIncomingCallCallback` / `setCallCancelledCallback` | Same callbacks; `socketService` is the spec-008 de-Reduxed singleton | foreground alert + caller-cancel dismiss. |
| `AsyncStorage` `pendingIncomingCalls` / `pendingAcceptIntent` read-and-clear | `lib/storage.ts` same keys, same read-and-clear semantics, replayed in `useCallBootstrap` | killed-state replay (research.md (d)). |
| Dedupe via `pendingAcceptCallIds`/`uuidByCallId`; foreground push dismissed by AppDelegate `endCall(reason:4)` + JS `reportEndCallWithUUID` backup | Identical logic preserved in the de-Reduxed singleton | socket+push de-dup (FR-010); foreground native dismiss (FR-013); app-state↔push (research.md (e)). |
