# Research: Incoming Call Handling (Phase 0)

This is the highest-risk migration in the project. The whole feature depends on native push +
CallKit/Notifee behaviour that cannot run in Expo Go or a simulator, so the decisions below are about
*how* the legacy bare-RN native plumbing is reproduced through Expo config plugins and de-Reduxed
singletons. Each section maps to a brief item (a)–(e).

## (a) Why dev-client / prebuild is mandatory

- **No Expo Go.** The feature requires custom native code that Expo Go does not bundle: PushKit
  (`react-native-voip-push-notification`), CallKit (`react-native-callkeep`), Firebase messaging,
  Notifee, WebRTC/LiveKit, plus an `aps-environment` entitlement, the `voip` background mode, and an
  AppDelegate that implements `PKPushRegistryDelegate`. Expo Go ships a fixed native binary and cannot
  load any of these. This is also mandated by Constitution V.
- **Continuous native generation.** `ios/` and `android/` are git-ignored; `expo prebuild` regenerates
  them from `app.config.ts` plus the declared plugins. The legacy repo committed hand-edited
  `AppDelegate.swift` and `react-native.config.js`; in V2 those edits MUST be expressed as config
  plugins or they are lost on every prebuild. Anything we cannot get a plugin to emit is a blocker.
- **Why VoIP specifically forces a custom build.** iOS 13+ requires that, inside
  `pushRegistry(_:didReceiveIncomingPushWith:for:completion:)`, the app calls
  `CXProvider.reportNewIncomingCall` (via `RNCallKeep.reportNewIncomingCall`) **synchronously** before
  `completion()`; otherwise the OS terminates the app and may revoke the VoIP push entitlement. There is
  no JS-only way to satisfy this timing — it must live in native AppDelegate code emitted by a plugin.
  This is the single hardest constraint and the reason VoIP gets a dedicated local plugin.
- **Consequence for testing.** Acceptance must be run on physical devices with EAS/dev-client builds,
  with real APNs VoIP (sandbox/prod) and FCM. The plan's "Testing" entry reflects this.

## (b) Local VoIP config plugin design (`plugins/withVoipPush.js`)

There is no first-party Expo plugin for `react-native-voip-push-notification`, so a local plugin
reproduces what `mobileapp/ios/KiddiHub/AppDelegate.swift` did by hand. The current scaffold only adds
the background modes via `withInfoPlist`; it must be completed with the AppDelegate + entitlement mods.

What the plugin must emit (all iOS-only; the plugin is a no-op for Android):

1. **PushKit entitlement + capabilities.**
   - `infoPlist.UIBackgroundModes` includes `voip`, `remote-notification`, and `audio` (the scaffold
     already adds `voip` + `remote-notification`; `audio` is also needed for the in-call media and is
     present in `app.config.ts`).
   - `entitlements["aps-environment"]` = `development` for dev builds, `production` for release
     (`app.config.ts` currently sets `development`; release builds must flip it — the APNs *topic* is
     the VoIP topic, see below).
2. **AppDelegate hooks (`withAppDelegate`).** Reproduce the legacy Swift:
   - `import PushKit`, `import RNVoipPushNotification`, `import RNCallKeep`; declare
     `PKPushRegistryDelegate` on `AppDelegate`.
   - In `didFinishLaunchingWithOptions`, after `startReactNative(...)`, create the registry:
     `PKPushRegistry(queue: .main)`, `delegate = self`, `desiredPushTypes = [.voIP]`.
   - `pushRegistry(_:didUpdate:for:)` → `RNVoipPushNotificationManager.didUpdate(credentials, forType:)`
     (this is what surfaces the JS `register` event carrying the VoIP token).
   - `pushRegistry(_:didReceiveIncomingPushWith:for:completion:)` → read the payload
     (`callId`, `roomName`, `callerName`, `callerId`, `hasVideo`, `callUuid`), call
     `RNCallKeep.reportNewIncomingCall(uuid, ... fromPushKit: true, payload:)` **synchronously**, then
     `RNVoipPushNotificationManager.didReceiveIncomingPush(...)`, then `completion()`.
   - **Foreground dismiss:** if `UIApplication.shared.applicationState == .active`, call
     `RNCallKeep.endCall(withUUID: uuid, reason: 4)` (`CXCallEndedReason.answeredElsewhere`) right after
     `reportNewIncomingCall`, so the native CallKit UI is torn down immediately and the in-app Alert is
     the only UI. JS keeps a backup `reportEndCallWithUUID(uuid, 4)` in `onIosVoipPush` for the case
     where native did not win the race. (FR-013.)
3. **APNs VoIP topic = `<bundleId>.voip`.** The backend must address VoIP pushes to the topic
   `com.kiddihub.voip` (or `com.kiddihub.<flavor>.voip`). The client registers its token with the
   *actual* runtime bundle id (read at runtime, not hard-coded) so the backend builds the correct
   topic; a wrong topic yields `BadDeviceToken` / silent non-delivery. This is why the legacy code sent
   `bundleId` in the `/voip/token` body and why `api/voip.ts` keeps that field.
4. **Implementation approach.** Prefer string-injection via `withAppDelegate` (the file is Swift in SDK
   54). Because `RCTReactNativeFactory`/`startReactNative` is Expo-managed, the plugin must insert into
   the generated delegate carefully (anchor on `startReactNative` and the class declaration). The
   community plugins for `react-native-callkeep` and `react-native-webrtc` handle their own native
   linking; this plugin only adds the PushKit/registry glue they do not.

## (c) iOS-only CallKeep guard now that prebuild removes `react-native.config.js`

- **The legacy problem.** On Android, autolinking `react-native-callkeep` registers a Telecom
  `VoiceConnectionService`. When `displayIncomingCall` runs, the system claims audio routing like a
  real phone call, and LiveKit gets no audio. The legacy app solved this two ways at once: (1) a
  `react-native.config.js` that disabled the CallKeep native module's Android autolink, and (2) a JS
  lazy `require('react-native-callkeep')` only when `Platform.OS === 'ios'` (a static import would touch
  `NativeModules.RNCallKeep` at module-evaluation time and throw a TurboModule parse error on Android).
- **What changes under prebuild.** `react-native.config.js` does not survive continuous native
  generation — `expo prebuild` regenerates the native projects from `app.config.ts`, so the autolink
  opt-out must be expressed differently. Options, in order of preference:
  1. Use `@config-plugins/react-native-callkeep` and configure it so the Android Telecom
     `ConnectionService` is not installed; if the plugin cannot suppress it, add a local plugin
     `mod` that removes the `ConnectionService`/`<service>` entry it would add to
     `AndroidManifest.xml`. Android intentionally never instantiates CallKeep (Notifee is the Android
     UI), so the manifest entry is dead weight at best and an audio-routing hazard at worst.
  2. Keep the **runtime JS guard regardless**: in `services/incomingCallService.ts`,
     `const RNCallKeep = Platform.OS === 'ios' ? require('react-native-callkeep').default : null;`
     and gate every call site on `Platform.OS === 'ios'`. With the New Architecture this is even more
     important, because eagerly touching a TurboModule that is not present on Android throws on
     evaluation.
- **Net rule.** iOS = PushKit + CallKeep (CallKit). Android = Notifee full-screen `CALL` notification,
  never Telecom. The divergence is documented here (Constitution V) and enforced both at build time
  (plugin) and at runtime (the `Platform.OS` lazy require).

## (d) Killed-state cold-start replay sequence

This is the P3 path (FR-008/FR-009) and the most timing-sensitive. The legacy flow split across
`backgroundCallHandler.ts` (headless), `incomingCallService.ts` (singleton), and `AppNavigator`
(replay). In V2 the replay moves into `hooks/useCallBootstrap.ts`.

**Android (FCM data → Notifee → killed answer):**
1. App killed. Backend sends an FCM **data** message `{ type:'incoming_call', callId, roomName,
   callerId, callerName, callerAvatar }`. `setBackgroundMessageHandler` runs headless (registered at
   module scope via `import '@/services/backgroundCallHandler'` in `app/_layout.tsx`).
2. The handler persists the call to `pendingIncomingCalls` (storage) and displays the Notifee CALL
   notification (full-screen, answer/reject actions, looping ringtone, `ongoing`, `bypassDnd`).
3. User taps **Answer** → `notifee.onBackgroundEvent` (also registered at module scope) runs headless:
   cancels the notification, persists `pendingAcceptIntent = callId`, and (if the singleton happens to
   be initialized in a background-alive case) calls `incomingCallService.markAcceptIntent(callId)`.
   Tapping the body only opens the app (FR-014); **Reject** ends the call by id and removes the pending
   entry.
4. The OS launches the app. `app/_layout.tsx` mounts `useCallBootstrap`, which on mount calls
   `incomingCallService.replayPendingCalls()` → reads-and-clears `pendingIncomingCalls`, and for each
   entry calls `callService.registerIncomingCall(payload)` (populates `call.store`).
5. When the React Query user profile resolves, `useCallBootstrap` calls
   `incomingCallService.setLocalActor(profile)` then `tryProcessPendingAccept()`. The latter reads the
   `pendingAcceptIntent` (and the in-memory `pendingAcceptCallIds` set), confirms `call.store.callId`
   matches the persisted intent, and calls `callService.acceptIncomingCall(actor)` → LiveKit connect →
   `router.push('/call/[callId]')`. No extra taps (SC-004).

**iOS (VoIP push → CallKit → killed answer):**
1. App killed. APNs delivers the VoIP push; AppDelegate (from `withVoipPush`) synchronously
   `reportNewIncomingCall(uuid, payload:)` → native CallKit ring screen.
2. User taps **Answer** on the CallKit screen. The OS launches the app and CallKeep buffers the answer
   event; once JS loads it is replayed via `didLoadWithEvents` / `getInitialEvents`
   (`replayCallKeepEvent`). There is a documented race: `onIosAnswer` can fire **before**
   `onIosVoipPush` has populated the `callUUID→callId` map → the answer is queued in
   `pendingAnswerUuids` and replayed when the push payload arrives.
3. `onIosAnswer` calls `RNCallKeep.setCurrentCallActive(uuid)` early (system in-call timer + audio
   session). If `localActor` is not yet set (profile not loaded), it `markAcceptIntent(callId)` and
   returns; `useCallBootstrap`'s `setLocalActor` → `tryProcessPendingAccept` later replays the accept.

**Ordering invariant.** `registerIncomingCall` must populate `call.store.callId` *before*
`tryProcessPendingAccept` can succeed; that is why `replayPendingCalls()` runs on mount and the accept
replay is gated on both `localActor` present and `call.store.callId === intentCallId`. This preserves
the legacy `tryProcessPendingAccept` guard (`if (!currentCallId) return;`).

## (e) App-state ↔ push interplay (backend skips push when `user:state === 'active'`)

- **The duplication risk.** A call can arrive on two channels at once: the socket `call:incoming` event
  (live, foreground or background-alive) and the out-of-band push (VoIP on iOS, FCM on Android). If
  both fire, the callee could see two alerts and answering could connect twice (violates SC-001/SC-003).
- **Backend-side suppression.** The client reports its lifecycle to the backend via
  `socketService.reportAppState('active' | 'background')` (spec 008), which emits `user:state`. When the
  backend knows `state === 'active'`, it **skips** the VoIP/FCM push and relies on the socket
  `call:incoming` to drive the in-app prompt (FR-016, SC-007). When the app goes background/killed the
  socket disconnects (or state flips to `background`), so the backend sends the push instead.
- **Client-side de-dup (belt and braces).** Because the two states can overlap during transitions, the
  singleton still de-dups locally:
  - `handleIncomingCall` early-returns if the callId is already in `pendingAcceptCallIds` or
    `uuidByCallId` (the same call already registered).
  - In the foreground, an arriving VoIP push (`onIosVoipPush`) checks
    `useCallStore.getState().callId === callId`; if the socket already registered/showed the Alert, it
    does **not** show a second one, and it dismisses the transient CallKit UI
    (`reportEndCallWithUUID(uuid, 4)`), backing up the native AppDelegate foreground dismiss.
- **Foreground = in-app prompt only.** On both platforms, when `AppState.currentState === 'active'`,
  the only UI is the in-app prompt (Alert/modal). iOS additionally tears down any CallKit UI raised by a
  racing push; Android simply shows the prompt instead of the Notifee notification. This is the
  observable contract behind FR-002, FR-013, and SC-007.

## Open questions / risks to validate during implementation

- Whether `@config-plugins/react-native-callkeep` can fully suppress the Android Telecom
  `ConnectionService`, or whether a local manifest-stripping `mod` is required (section (c), option 1).
- Exact `withAppDelegate` injection anchors for the Expo-managed Swift `AppDelegate` so the PushKit
  delegate methods and the registry creation survive prebuild cleanly (section (b)).
- Confirm the backend's VoIP APNs topic matches `<runtime bundleId>.voip` across dev/prod flavors and
  that `aps-environment` is flipped to `production` for release builds (section (b), item 3).
- Notifee channel `calls` (importance MAX, `bypassDnd`, looping ringtone) must be created before the
  first background notification; confirm Notifee's Expo plugin creates it or create it at app startup
  (ported from `BackgroundNotificationManager.createNotificationChannel`).
