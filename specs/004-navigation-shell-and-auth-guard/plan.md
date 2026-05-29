# Implementation Plan: Navigation Shell and Auth Guard

**Branch**: `004-navigation-shell-and-auth-guard` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-navigation-shell-and-auth-guard/spec.md`

## Summary

Replace the legacy hand-built React Navigation tree (`AppNavigator` → `MainNavigator` /
`AuthNavigator`) and its stored-navigation-ref pattern with an Expo Router file-based shell.
A root layout mounts all providers, gates render on auth-store hydration behind the splash,
registers the background-call side-effect import, and mounts the cross-cutting lifecycle
hooks. An authenticated route group gates on session validity with `<Redirect>` and routes
by role (`useRole()`) into parent/consultant tab groups. The call route is a fullscreen modal
with the back gesture disabled. Parameterized routes (`chat/[conversationId]`,
`report/[conversationId]`, `call/[callId]`) expose typed params. The scaffold for all of
these files already exists; this feature finalizes the routing contract and wiring (real
screen contents are delivered by their own specs).

## Technical Context

**Language/Version**: TypeScript (strict mode), React 19, React Native 0.81.x, Expo SDK 54
(New Architecture ON).

**Primary Dependencies**: `expo-router` (typed routes, file-based), `zustand` + `immer`
(+ `persist` via `platformStorage`) for session/UI state, `@tanstack/react-query` for server
state (user profile), `axios` (API client) behind `useUserProfile`, `react-native-paper`
(MD3 provider/theme), `i18next` (provider), `react-native-safe-area-context`,
`react-native-keyboard-controller`, `react-native-gesture-handler`, `expo-splash-screen`.
`react-hook-form` + `zod` are used by downstream screen specs, not by this shell (zod is used
here only to validate route params where they drive behaviour).

**Storage**: Persisted auth session via `platformStorage` (AsyncStorage) — consumed, not
defined here. React Query cache holds the user profile that feeds `useRole`.

**Testing**: Manual verification against the spec acceptance scenarios (launch in three
session states; call presentation; deep links). Automated tests OPTIONAL for this foundation
shell.

**Target Platform**: Native iOS + Android only (no web). Dev-client builds only (never Expo Go).

**Project Type**: Mobile app (Expo Router single app project at repo root).

**Performance Goals**: No visible flash of the wrong area on launch; landing presented as soon
as auth hydration completes (splash held until then).

**Constraints**: No manual navigator trees, no central route registry, no stored navigation
ref (Principle II). Singletons navigate via the global `router`. Role logic lives in exactly
one place shared by the guard and deep-link routing.

**Scale/Scope**: One root layout, one auth-group layout, one app-group guard layout, two role
tab layouts, and the routed placeholders/redirects (login, home, messages/inbox, notifications,
account, chat, report, call, not-found). ~18 files, all already scaffolded.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server vs Client State** — PASS. Session is client state in `useAuthStore` (zustand +
  persist). Role derives from the user **profile** which is server state in React Query
  (`useUserProfile` → `useQuery(['user','profile'])`). No server list is cached in zustand and
  no UI state leaks into the query cache.
- **II. File-Based Routing via Expo Router** — PASS. All navigation is files under `app/`.
  Gating uses `<Redirect>` in `(auth)/_layout.tsx`, `(app)/_layout.tsx`, and the `home.tsx`
  landing redirect. The legacy `setNavigation/getNavigation` ref and `CommonActions.reset`
  are removed; imperative navigation (push handler, call bootstrap) uses the global `router`.
  Route params that drive behaviour are validated with zod.
- **III. Framework-Agnostic Singletons** — PASS. The shell only *imports* `backgroundCallHandler`
  for its module-scope side effect and *mounts* lifecycle hooks that call the singletons; the
  singletons (`socketService`, `incomingCallService`, `callService`) remain React-free and
  read state via `useXStore.getState()`. The shell adds no React coupling to them.
- **IV. Validated Config & Typed Boundaries** — PASS. `useRole` reads consultant ids only via
  `@/lib/env` (zod-validated `consultantIds`), never `process.env`. Route params are typed and
  validated at the route boundary. Strict TypeScript throughout; no `any`.
- **V. Native Modules Behind Config Plugins** — PASS (no change). This shell touches no native
  module directly; the call route is pure presentation config. Native integration stays in the
  call/push specs.

No violations. Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/004-navigation-shell-and-auth-guard/
├── plan.md       # This file
├── spec.md       # Feature spec (WHAT/WHY)
└── tasks.md      # Phased, story-grouped tasks
```

### Source Code (repository root)

```text
app/
├── _layout.tsx                       # Root: providers + splash gate on auth hydration +
│                                     #   side-effect import of services/backgroundCallHandler +
│                                     #   mounts useSocketLifecycle/useCallBootstrap/usePushNavigation +
│                                     #   declares (auth), (app), call/[callId] (fullScreenModal)
├── +not-found.tsx                    # Unmatched-path fallback → Link to /(app)/home
├── (auth)/
│   ├── _layout.tsx                   # If session valid → <Redirect> into app; else render Stack
│   └── login.tsx                     # Placeholder (real form: spec 005)
├── (app)/
│   ├── _layout.tsx                   # Guard: if !isSessionValid → <Redirect> to login;
│   │                                 #   role branch (consultant vs parent) via useRole()
│   ├── home.tsx                      # Landing redirect → role tab (messages | inbox)
│   ├── (parent)/
│   │   ├── _layout.tsx               # Parent Tabs: messages, notifications, account
│   │   ├── messages.tsx              # Placeholder (spec 002/006)
│   │   ├── notifications.tsx         # Placeholder
│   │   └── account.tsx               # Placeholder
│   ├── (consultant)/
│   │   ├── _layout.tsx               # Consultant Tabs: inbox, notifications, account
│   │   ├── inbox.tsx                 # Placeholder
│   │   ├── notifications.tsx         # Placeholder
│   │   └── account.tsx               # Placeholder
│   ├── chat/[conversationId].tsx     # Typed params {conversationId, nodeType?} (spec 006)
│   └── report/[conversationId].tsx   # Typed params {conversationId} (spec 013)
└── call/[callId].tsx                 # Typed params {callId, role?}; fullscreen modal (spec 009)

hooks/
├── useRole.ts                        # Role from profile + env.consultantIds (ports isUserConsultant)
├── useUserProfile.ts                 # Server state for profile (feeds useRole)
├── useSocketLifecycle.ts             # Mounted by root layout (spec 008)
├── useCallBootstrap.ts               # Mounted by root layout (spec 010)
└── usePushNavigation.ts              # Mounted by root layout (spec 011)

store/
└── auth.store.ts                     # Session: isHydrated, isSessionValid(), logout (consumed)

services/
└── backgroundCallHandler.ts          # Module-scope side-effect import in root layout (spec 010)

lib/
└── env.ts                            # consultantIds source for useRole
types/
└── index.ts                          # UserRole = 'consultant' | 'parent'
```

**Structure Decision**: Expo Router single-app project at repo root. The `(auth)` /
`(app)` route groups replace `AuthNavigator` / `MainNavigator`; `(app)/_layout.tsx` replaces
the `AppNavigator` auth-guard + the `MainNavigator` role-based `initialRouteName`. The two
role tab groups `(parent)` / `(consultant)` replace the single legacy stack that branched on
`isUserConsultant`. The call route is hoisted to the **root** stack (`app/call/[callId].tsx`)
so it can layer over both the auth and app groups and over a cold-launch landing.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp/src) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `routes/AppNavigator.tsx` `NavigationContainer` + root `Stack` (`Main`/`Auth`) | `app/_layout.tsx` root `Stack` declaring `(auth)`, `(app)`, `call/[callId]` | Container is implicit in expo-router |
| `AppNavigator` `bootstrapAsync` + `restoreToken` + `isLoading` gate | `auth.store` persist `onRehydrateStorage` → `isHydrated`; root layout returns `null` until hydrated and holds splash | Replaces `ActivityIndicator` loading screen |
| `AppNavigator` `useEffect(isAuthenticated && token → socketConnect)` + `AppState` reporting | `useSocketLifecycle()` mounted in root layout (spec 008) | Side effects move out of the navigator |
| `AppNavigator` `Promise.all([readAndClearPendingCalls, readAndClearAcceptIntent])` replay | `useCallBootstrap()` mounted in root layout (spec 010) | Cold-start call replay |
| `AppNavigator` `getInitialNotification` / `onNotificationOpenedApp` + `CommonActions.reset` | `usePushNavigation()` using global `router` (spec 011) | No `reset`; declarative deep links |
| `AppNavigator` `setLocalActor` from profile + `currentSchool` | `useCallBootstrap` `setLocalActor(profile)` (spec 010) | Out of this feature's scope |
| `AppNavigator` `setNavigation/getNavigation` ref + `navigationTrackingService` wiring | Global `router` from expo-router + `services/navigationTracker` | Principle II: no stored nav ref |
| `index.js` `registerBackgroundCallHandler()` | `import '@/services/backgroundCallHandler'` at module scope in `app/_layout.tsx` | Registers before any React mounts |
| `routes/AuthNavigator.tsx` (`Login`) | `app/(auth)/` group + `login.tsx`; `(auth)/_layout` redirects if signed in | |
| `routes/MainNavigator.tsx` `initialRouteName` from `isUserConsultant(user.id)` | `app/(app)/_layout.tsx` role branch via `useRole()` + `app/(app)/home.tsx` landing redirect | Role split into two tab groups |
| `MainNavigator` `Message` / `ConversationConsultant` screens | `(parent)/messages.tsx` / `(consultant)/inbox.tsx` | |
| `MainNavigator` `Notification`, `Account` | `notifications.tsx` + `account.tsx` in both tab groups | |
| `MainNavigator` `Chat` (`{conversationId}`), `Report` (`{conversationId}`) | `(app)/chat/[conversationId].tsx`, `(app)/report/[conversationId].tsx` | Typed params via `useLocalSearchParams` |
| `MainNavigator` `Call` `options={{presentation:'fullScreenModal', gestureEnabled:false}}` | `app/call/[callId].tsx` declared with same options in root `Stack.Screen` | Hoisted to root |
| `routes/types.ts` `MainStackParamList` / `AuthStackParamList` | Per-route typed `useLocalSearchParams<…>()` + zod validation where behaviour-driving | No central param list registry |
| `utils/consultantUtils.isUserConsultant` reading `@env CONSULTANT_IDS` | `hooks/useRole.ts` reading `env.consultantIds` (`@/lib/env`, zod) | Principle IV |

### Notable behavioural deltas

- Legacy defaulted to the `Message` route while the profile loaded; V2 preserves this by
  defaulting `useRole()` to `parent` until the profile is available (FR-008).
- Legacy redirected to `Auth` reactively via `navigationRef.reset` on logout; V2 does this
  declaratively — the `(app)/_layout` `<Redirect>` fires the moment `isSessionValid()` flips
  false (FR-015).
- Legacy mixed the role decision in `MainNavigator` and the consultant deep-link branch in
  `AppNavigator`; V2 consolidates role into the single `useRole()` hook shared by the guard
  and `usePushNavigation` (FR-007).

## Phase 0 / Phase 1 outputs

No `research.md` or `data-model.md` required: the migration mapping above fully captures the
legacy→V2 transformation, all target files are already scaffolded, and no new data model is
introduced (session and profile are owned by other specs). Proceed directly to tasks.
