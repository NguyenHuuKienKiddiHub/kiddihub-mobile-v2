# Implementation Plan: Account and Profile

**Branch**: `012-account-and-profile` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-account-and-profile/spec.md`

## Summary

Build the V2 Account screen for both roles: a profile header (name, photo, role label), a
language switch (vi/en), and a clean sign-out. The profile is server state read through the
existing `useUserProfile` React Query hook; the role label comes from the existing `useRole`
hook. The language choice is client/UI state in the existing `store/language.store.ts`, which
drives `lib/i18n` (i18next `changeLanguage`) and persists via `platformStorage`. Sign-out is a
single orchestration — a new `hooks/useLogout` — that runs a fixed teardown sequence:
`auth.store.logout()` → `socketService.disconnect()` (spec 008) → `deleteUserNotifySettings()` for
this device (spec 011) → `clearQueryCache()` (already in `lib/query-client`) → `router.replace('/(auth)/login')`.
This replaces the legacy `AccountScreen` + `authSlice.logout` + `languageSlice` + the inline
`clearNotificationRegistration`/`FCMHelper.clearLocalFCM` + `userApiSlice.util.resetApiState()` +
`resetStack('Auth')` flow, removing Redux/RTK Query and the manual navigation reset.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x

**Primary Dependencies**: Expo SDK 54 (dev-client, New Architecture), `expo-router` (typed routes,
global `router`), `@tanstack/react-query` (`useUserProfile` query + `queryClient.clear()` on
logout), `zustand` + `immer` (`auth.store`, `language.store` — the latter persisted via
`platformStorage`), `axios` (the `apiClient` for the profile and the noti client for push
deregistration), `react-native-paper` (MD3, primary `#18AD4A`, Nunito), `i18next` (vi/en, via
`lib/i18n`). No `react-hook-form`/`zod` form here (no editable fields); zod is used only if the
profile response needs boundary parsing in `useUserProfile`.

**Storage**: Language preference = `store/language.store.ts` persisted (`kiddihub-language`) via
`platformStorage`. Auth/session = `store/auth.store.ts` persisted (`kiddihub-auth`). Profile =
React Query cache. On sign-out, `clearQueryCache()` clears the in-memory cache AND removes the
persisted `kiddihub-query-cache` entry; `auth.store.logout()` clears the persisted token.

**Testing**: Manual acceptance per spec scenarios on iOS + Android dev-client. Focused checks for
the sign-out sequence (ordering, and that it completes even when `deleteUserNotifySettings` rejects
or the device is offline — FR-014/SC-003) and that the persisted query cache + auth token are gone
after sign-out (SC-002).

**Target Platform**: iOS + Android only (no web)

**Project Type**: Mobile (Expo Router app + hooks/store/services/lib layers in repo root)

**Performance Goals**: Profile header visible < 2s (SC-001); language change reflected < 1s
(SC-004); sign-out reaches the sign-in screen in 100% of attempts incl. offline (SC-003).

**Constraints**: Sign-out MUST be idempotent (repeated taps run once) and MUST not strand the user
signed-in on partial failure (server push deregistration is best-effort). 0% of prior-user data
visible after sign-out (SC-002). Language change is local-only (no network).

**Scale/Scope**: Two thin route files (parent + consultant `account.tsx`) rendering one shared
account view, ~2 presentational components (profile header + language selector), one new
`hooks/useLogout`, reuse of `useUserProfile`/`useRole`/`language.store`/`clearQueryCache`. No
native modules added; depends on subsystems delivered by specs 008 (socket) and 011 (push).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server state vs client state (NON-NEGOTIABLE)**: PASS. The profile (server data) lives ONLY
  in React Query (`useUserProfile`). The language preference (UI/session) lives ONLY in
  `language.store`. Sign-out purges server state via `clearQueryCache()` (React Query) and clears
  session state via `auth.store.logout()` (Zustand) — no server data is cached in Zustand and no UI
  state is put in the query cache.
- **II. File-based routing via Expo Router**: PASS. The screen is the existing route files
  `app/(app)/(parent)/account.tsx` and `app/(app)/(consultant)/account.tsx`. Post-logout
  navigation uses the global `router.replace('/(auth)/login')` (replacing the legacy
  `resetStack('Auth')`); the back stack is dropped by `replace`, and the `(app)` group `_layout`
  guard already redirects away once `isAuthenticated` flips false. No navigator tree, no route
  registry, no stored nav ref.
- **III. Framework-agnostic singletons**: PASS. `useLogout` calls `socketService.disconnect()` (a
  plain singleton, spec 008/III) and the noti push deregistration; neither couples the singleton to
  React/Query in its signature. The hook is just the React-side caller that sequences these plus
  store/cache/router operations.
- **IV. Validated config & typed boundaries**: PASS. The profile base URL comes via `apiClient` /
  `endpoints.user.profile` and the push deregistration via the noti client / `env` (no `@env`, no
  hard-coded URL — the legacy `DeviceInfo`/`messaging`/inline base URLs are gone). `strict` on; the
  `UserProfile` type replaces the legacy `data: any`. Profile fields are read defensively
  (full_name → username; image → placeholder) per FR-002.
- **V. Native modules behind config plugins; dev-client only**: PASS. No new native modules. Push
  token lifecycle (Firebase messaging / Notifee) and its config plugins are owned by spec 011; this
  feature only invokes the already-plugged push-deregistration on sign-out. The legacy direct
  `@react-native-firebase/messaging` + `react-native-device-info` calls in `AccountScreen` are not
  reintroduced here.

No violations — Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/012-account-and-profile/
├── plan.md              # This file
└── spec.md              # Feature specification
```

### Source Code (repository root)

```text
app/(app)/
├── (parent)/
│   └── account.tsx              # EDIT — replace placeholder; render shared <AccountView role="parent" />
└── (consultant)/
    └── account.tsx              # EDIT — replace placeholder; render shared <AccountView role="consultant" />

components/account/
├── AccountView.tsx              # ADD — shared screen body: profile header + language selector + sign-out
├── ProfileHeader.tsx            # ADD — name/photo/role-label header (FR-001..FR-003)
└── LanguageSelector.tsx         # ADD — vi/en picker bound to language.store (FR-004..FR-007)

hooks/
├── useUserProfile.ts            # EXISTS — React Query profile (header source); reused
├── useRole.ts                   # EXISTS — role label source (parent/consultant); reused
└── useLogout.ts                 # ADD — orchestrates the sign-out teardown sequence (FR-008..FR-014)

store/
├── auth.store.ts                # EXISTS — logout() clears token/flag (FR-009); reused
└── language.store.ts            # EXISTS — setLanguage() persists + i18n.changeLanguage (FR-005,FR-006)

services/
└── socketService.ts             # EXISTS (spec 008) — disconnect() called on logout (FR-010)

lib/
├── i18n.ts                      # EXISTS — i18next instance driven by language.store (FR-005)
└── query-client.ts              # EXISTS — clearQueryCache() purges server cache on logout (FR-012)

api/
└── (noti client / endpoints)    # EXISTS (spec 011) — deleteUserNotifySettings(device) for push deregistration (FR-011)
```

**Structure Decision**: Mobile Expo Router layout (repo root). Two role route files stay thin and
delegate to a single `components/account/AccountView`, so the screen body is written once and only
the role differs (matching the legacy single `AccountScreen`, but now reached from both role
groups). All session-teardown logic is centralized in `hooks/useLogout` so the fixed sequence and
its idempotency/offline-tolerance live in one place rather than inline in the screen as in legacy.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `screens/AccountScreen.tsx` (single screen) | `app/(app)/(parent)/account.tsx` + `(consultant)/account.tsx` → `components/account/AccountView` | Reached from both role groups via file routing; one shared body. |
| `useGetUserProfileQuery()` (RTK, `/account?with=profile,schools`) | `hooks/useUserProfile` (React Query, `endpoints.user.profile`) | Server state moves to React Query (Principle I). |
| `isUserConsultant(user.id)` + hard-coded `'Tư vấn viên'`/`'Chủ trường'` | `useRole()` + i18n role-label keys | Role from `env.consultantIds`; labels localized, no inline VN strings. |
| `user?.profile?.image` ?? `static.kiddihub.com/.../parent_avt.png`; `full_name` ?? `username` | `ProfileHeader` same fallbacks (FR-002) | Placeholder photo + identifier fallback preserved. |
| `languageSlice` (`changeLanguage` → `i18next.changeLanguage`, not persisted) | `store/language.store.ts` `setLanguage()` (persisted `kiddihub-language` via `platformStorage`) → `lib/i18n` | Now persists across launches (FR-006); was session-only in legacy. |
| `components/shared/LanguageSelector.tsx` (vi only, local `useState` modal) | `components/account/LanguageSelector.tsx` bound to `language.store` (vi + en) | English enabled per spec assumption; selection state from store, not local. |
| `handleLogout`: `clearNotificationRegistration()` (DELETE notify settings via `DeviceInfo.getUniqueId()`) | `useLogout` → `deleteUserNotifySettings(device)` (spec 011) | Push deregistration owned by spec 011; best-effort, must not block logout (FR-014). |
| `FCMHelper.clearLocalFCM()` (`messaging().deleteToken()` + clear `notificationRegistered`) | spec 011 push subsystem (invoked from `useLogout`) | No direct `@react-native-firebase/messaging` in this feature (Principle V). |
| `dispatch(logout())` (`authSlice`, `AsyncStorage.removeItem('authData')`) | `useAuthStore.getState().logout()` (clears persisted `kiddihub-auth`) | Session clear in Zustand (Principle I); token persistence handled by store. |
| `dispatch(userApiSlice.util.resetApiState())` | `clearQueryCache()` (`lib/query-client`: `queryClient.clear()` + remove `kiddihub-query-cache`) | Purges in-memory + persisted server cache so no prior-user data leaks (FR-012, SC-002). |
| (implicit) socket left connected | `socketService.disconnect()` (spec 008) | Explicit real-time teardown added (FR-010). |
| `resetStack('Auth')` (`routes/navigationUtils`) | `router.replace('/(auth)/login')` + `(app)` `_layout` guard | Declarative routing; back stack dropped by `replace` (Principle II, FR-013). |

### Sign-out sequence (in `hooks/useLogout`)

Ordering is fixed and the network step is best-effort so logout never strands the user
(FR-014/SC-003):

1. Guard against re-entry (idempotent; repeated taps run once).
2. `await deleteUserNotifySettings(device)` for this device — wrapped in try/catch; failure/offline
   is logged and ignored (best-effort, spec 011).
3. `socketService.disconnect()` (spec 008).
4. `useAuthStore.getState().logout()` — clears token + `isAuthenticated` (persisted store updated).
5. `await clearQueryCache()` — clears React Query memory + persisted cache.
6. `router.replace('/(auth)/login')` — the `(app)` guard also redirects on the now-false session.

> Step 2 may instead run before disconnect while the socket/auth are still live if push
> deregistration is server-authenticated; either way it is best-effort and never blocks steps 3-6.
