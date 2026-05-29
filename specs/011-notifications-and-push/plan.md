# Implementation Plan: Notifications and Push

**Branch**: `011-notifications-and-push` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-notifications-and-push/spec.md`

## Summary

Re-implement the notification inbox and the FCM push pipeline on the V2 stack, splitting the legacy
god-object `BackgroundNotificationManager` (which did channels + permissions + token fetch + FCM
foreground/background handlers + Notifee display + navigation, all coupled to the React Navigation
ref) into small, single-responsibility pieces. The inbox list moves out of the legacy
`notificationSlice` (a hand-rolled append/dedupe/pagination reducer) into a TanStack
`useInfiniteQuery`; only the derived unread badge stays in Zustand (`store/notification-ui.store.ts`,
already scaffolded). FCM/Notifee plumbing becomes plain modules: `lib/firebase.ts` (messaging access
+ token + permission), `lib/notifee.ts` (channels + foreground display), `api/notifications.ts`
(list + mark-read) and `api/notify-settings.ts` (register/delete token). Deep-link navigation moves
off `CommonActions.reset()`/the stored nav ref onto the global expo-router `router` inside
`hooks/usePushNavigation` (getInitialNotification + onNotificationOpenedApp). Foreground suppression
moves off the legacy `navigationService` into the React-free `services/navigationTracker` singleton,
fed by `hooks/useNotificationTracker` (which reads `usePathname()`/route params). This feature also
provides the FCM device-token registration on login / cleanup on logout that the call/VoIP feature
(VoIP push routing) depends on.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x, Expo SDK 54 (New
Architecture ON).

**Primary Dependencies**: `expo-router` (typed file routes + global `router` for imperative
deep-link navigation), `@tanstack/react-query` (server state: `useInfiniteQuery` for the inbox,
`useMutation` for mark-read and token register/delete), `zustand` + `immer` (UI-only unread badge in
`store/notification-ui.store.ts`), `axios` (`api/client.ts` for the main user/notify-settings API;
`api/noti-client.ts` for the notification-list backend at `noti.kiddihub.site`),
`@react-native-firebase/messaging` (FCM token + foreground/background/killed message handlers),
`@notifee/react-native` (Android channels + local foreground notification display + press events),
`react-hook-form` + `zod` (route-param validation for the chat deep link; zod validation of inbox/
payload boundaries), `react-native-device-info` (stable per-device id for token registration).

**Storage**: Server cache is React Query, persisted to AsyncStorage via the existing `queryPersister`
in `lib/query-client.ts`; the inbox is purged on logout via the existing `clearQueryCache()`. A small
persisted flag tracks whether the current device/user token is already registered (replacing the
legacy `AsyncStorage 'notificationRegistered'` key) via `shared/platform/storage`. No server lists in
Zustand.

**Testing**: Hook/component tests for the inbox (pagination append/dedupe, read-state, empty state)
and for `navigationTracker.shouldDisplayNotification`. Manual acceptance on a dev-client real-device
build for the three push states (foreground/background/killed), deep-link landing, token register on
login / delete on logout, and token-refresh re-registration.

**Target Platform**: iOS + Android only (no web), dev-client builds (never Expo Go).

**Project Type**: Mobile app (Expo Router) consuming a remote REST API plus FCM push transport.

**Performance Goals**: First inbox page visible < 2 s (SC-001); mark-read reflected < 1 s (SC-004);
deep-link landing reliable on cold start once the app is ready (SC-007); 60 fps inbox scroll.

**Constraints**: Zero duplicate/missing inbox items across pagination (SC-002); zero foreground
banners for the actively-viewed conversation (SC-005); zero leakage of a prior account's
notifications after logout (SC-006); token register/permission failures non-fatal to login/chat
(FR-014); background/killed message handler must run headless with no component tree (Principle III).

**Scale/Scope**: Two existing routes (parent + consultant `notifications.tsx`), two new api modules,
two new lib modules, one new types module, one new query-keys helper, two new hooks
(`useNotifications`, `useNotificationTracker`), and wiring of the already-scaffolded
`hooks/usePushNavigation` and `services/navigationTracker`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. The notification LIST and
  its read-state live ONLY in React Query (`useNotifications` = `useInfiniteQuery`; mark-read =
  `useMutation` with cache update + invalidation). Zustand holds ONLY the derived unread badge
  (`notification-ui.store`). A foreground push that creates a new notification updates the inbox via
  `queryClient.setQueryData`/invalidation, never a parallel store. This deliberately dismantles the
  legacy `notificationSlice` append/dedupe/pagination reducer.
- **II. File-Based Routing via Expo Router** — PASS. Destinations are the existing file routes
  `app/(app)/(parent)/notifications.tsx`, `app/(app)/(consultant)/notifications.tsx`, and
  `app/(app)/chat/[conversationId].tsx`. Deep linking uses the global `router` (no `CommonActions`,
  no stored navigation ref, no `getNavigation()`). The chat route params (`conversationId`,
  `nodeType`) are validated with zod.
- **III. Framework-Agnostic Singletons for Side-Effectful Subsystems** — PASS. `navigationTracker`
  stays a plain React-free singleton (no React, no store-library types in its signatures), fed by a
  React hook (`useNotificationTracker`). The FCM background/killed message handler and the
  notification press handler navigate via the global `router` and read/write stores through
  `getState()`, so they run headless when no component tree exists. `lib/firebase.ts` /
  `lib/notifee.ts` expose plain functions.
- **IV. Validated Config & Typed Boundaries** — PASS. The notification-list base URL comes from
  `lib/env.ts` (`notiUrl`) via `api/noti-client.ts`; no `process.env`/hard-coded URLs. Inbox
  responses and incoming push payloads are parsed with zod at the boundary before entering the cache
  or driving navigation. `strict` TypeScript; any unavoidable `any` (legacy nested-payload shapes)
  carries an inline justification.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS. `@react-native-firebase/*` and
  `@notifee/react-native` are integrated via Expo config plugins declared in `app.config.ts`;
  `ios/`/`android/` are generated by `expo prebuild`. Never targets Expo Go. iOS vs Android
  divergence (Android requires Notifee channels + a runtime POST_NOTIFICATIONS prompt on API 33+; iOS
  uses `notifee.requestPermission` + `registerDeviceForRemoteMessages`) is guarded by `Platform`
  checks and documented here.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/011-notifications-and-push/
├── plan.md              # This file
└── spec.md              # Feature specification
```

### Source Code (repository root)

```text
api/
├── noti-client.ts                  # EXISTING — axios client for noti.kiddihub.site (inbox list)
├── client.ts                       # EXISTING — main API client (notify-settings register/delete)
├── endpoints.ts                    # EXISTING — has notifications.list + notifications.notifySettings
├── notifications.ts                # NEW — list (paginated) + markRead; zod-parsed responses
└── notify-settings.ts              # NEW — registerDeviceToken / deleteDeviceToken

lib/
├── env.ts                          # EXISTING — notiUrl source of truth
├── firebase.ts                     # NEW — messaging() access, getToken, requestPermission,
│                                   #        onTokenRefresh, getInitialNotification, onMessage,
│                                   #        setBackgroundMessageHandler
└── notifee.ts                      # NEW — createChannels (notifications + calls), displayNotification,
│                                   #        onForegroundEvent/press handling

hooks/
├── useNotifications.ts             # NEW — useInfiniteQuery inbox + useMutation markRead + unread badge sync
├── useNotificationTracker.ts       # NEW — usePathname()/route params → navigationTracker.setCurrent*
└── usePushNavigation.ts            # EXISTING STUB — wire getInitialNotification + onNotificationOpenedApp → router

services/
└── navigationTracker.ts            # EXISTING STUB — extend with school/route context + shouldDisplayNotification

store/
└── notification-ui.store.ts        # EXISTING — unread badge only (already scaffolded)

types/
└── notification.ts                 # NEW — Notification, NotificationPage, PushPayload zod schemas + types

app/(app)/(parent)/notifications.tsx     # EXISTING STUB — render inbox via useNotifications
app/(app)/(consultant)/notifications.tsx # EXISTING STUB — render inbox via useNotifications
app/(app)/chat/[conversationId].tsx      # EXISTING — deep-link target (parent + consultant via nodeType)
app/(app)/_layout.tsx                    # EXISTING — mount usePushNavigation + useNotificationTracker here
```

**Structure Decision**: Mobile Expo Router app, single project. This feature reuses the already
scaffolded `api/noti-client.ts`, `store/notification-ui.store.ts`, `services/navigationTracker.ts`,
`hooks/usePushNavigation.ts`, and the two `notifications.tsx` routes, and adds the small modules
listed above. Cross-cutting wiring (push-navigation hook + notification-tracker hook) is mounted once
in the authenticated group layout `app/(app)/_layout.tsx`; the FCM background/killed handler and
Notifee channel creation register at module load (headless-safe), per Principle III.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 target | Notes |
|---|---|---|
| `utils/BackgroundNotificationManager.ts` (god object) | split into `lib/firebase.ts` + `lib/notifee.ts` + `hooks/usePushNavigation.ts` + `services/navigationTracker.ts` | one responsibility per module; no nav ref |
| `createNotificationChannel()` (notifications + calls channels) | `lib/notifee.ts` `createChannels()` | Android-only guard kept; `calls` channel shared with call feature |
| `requestNotificationPermission()` (iOS notifee + Android POST_NOTIFICATIONS + FCM) | `lib/firebase.ts` `requestPushPermission()` + `getToken()` | `Platform` guards preserved; failures non-fatal (FR-014) |
| `_setupFCM()` `onMessage(...)` foreground handler + Notifee display | `lib/firebase.ts` `onMessage` → suppression check → `lib/notifee.ts` `displayNotification` | suppression via `navigationTracker.shouldDisplayNotification` |
| `registerBackgroundHandler()` / `setBackgroundMessageHandler` | `lib/firebase.ts` headless background handler (module scope) | runs with no component tree (Principle III) |
| `displayNotification()` Notifee config (channel, color `#18AD4A`, actions per screen) | `lib/notifee.ts` `displayNotification()` | same press-action semantics, MD3 primary color kept |
| `handleNotificationEvent()` PRESS/ACTION_PRESS → navigate | `lib/notifee.ts` `onForegroundEvent` press → `router` | branch on `screen`: Notification vs chat vs consultant chat |
| `navigateToChat()` / `navigateToNotification()` (CommonActions, `getNavigation()`, setTimeout retries) | `router.push('/(app)/chat/[id]?nodeType=...')` / `router.push('/(app)/(parent\|consultant)/notifications')` | typed routes; no triple-fallback retry hack |
| `AppNavigator` `getInitialNotification()` + `onNotificationOpenedApp()` + `CommonActions.reset()` | `hooks/usePushNavigation.ts` (mounted in `app/(app)/_layout.tsx`) | cold-start link applied once nav ready (FR-011) |
| `utils/fcmHelper.ts` `clearLocalFCM()` / `deleteToken()` / `notificationRegistered` flag | `api/notify-settings.ts` `deleteDeviceToken()` + `lib/firebase.ts` `deleteToken()`; flag via `shared/platform/storage` | called on logout (FR-007, FR-013) |
| `hooks/useNotifications.ts` `registerForNotifications()` + `pushTokenToBackend()` + `attachTokenRefreshListener()` | login flow → `useMutation` register; `lib/firebase.ts` `onTokenRefresh` → re-register | device id via `react-native-device-info` (FR-006, FR-008) |
| `hooks/useNotifications.ts` page/refresh/loadMore + manual append, plus `notificationSlice` | `hooks/useNotifications.ts` `useInfiniteQuery` (getNextPageParam from pagination meta) | dedupe/append handled by React Query, not a reducer (Principle I) |
| `store/slices/notificationSlice.ts` `markNotificationAsRead`/`addNotification`/totals | `useMutation` markRead + `queryClient.setQueryData`; unread badge in `notification-ui.store` | server list leaves Zustand entirely |
| `api/services/notificationService.ts` (RTK Query `getNotifications`, `NOTI_URL`) | `api/notifications.ts` over `api/noti-client.ts` (`env.notiUrl`) | URL from `lib/env`, response zod-parsed |
| `api/services/apiSlice.ts` `updateUserNotifySettings` / `deleteUserNotifySettings` | `api/notify-settings.ts` `registerDeviceToken({user_id, device_id, token})` / `deleteDeviceToken(device_id)` | over `api/client.ts`; `endpoints.notifications.notifySettings` |
| `services/navigationService.ts` `NavigationTrackingService` (route/conversation/school + `shouldDisplayNotification`) | `services/navigationTracker.ts` singleton, fed by `hooks/useNotificationTracker` (`usePathname`/params) | React-free; suppression for active chat AND active school list (FR-012) |
| `AppNavigator` `onStateChange`/`getCurrentRoute()` → `setCurrentRoute` | `hooks/useNotificationTracker` `usePathname()` + chat route params → `navigationTracker` | no `NavigationContainer` callbacks |
