# Implementation Plan: State & Storage Foundation

**Branch**: `003-state-and-storage-foundation` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-state-and-storage-foundation/spec.md`

## Summary

Provide the V2 data backbone — and nothing feature-specific. We replace the legacy
single Redux store (`configureStore` + `combineReducers` + `socketMiddleware` +
RTK Query reducers) with a clear two-layer split mandated by Constitution
Principle I: **client/session/UI state → focused Zustand stores** (some persisted
via `platformStorage`), and **server state → a single TanStack React Query client**
(with an AsyncStorage persister). Network access is two `axios` clients (main API +
noti) that inject `Authorization` from the auth store and a `User-Agent` header to
defeat Cloudflare bot rejection, and that sign the user out on `401`. On sign-out we
purge both the query cache (memory + persisted) so no data leaks between users.

The store/lib/api/shared files already exist in the scaffold; this plan documents
the design they implement, the legacy→V2 mapping, and the small set of remaining
wiring tasks (provider mount, hydration gate, logout purge orchestration).

## Technical Context

**Language/Version**: TypeScript 5.x (`strict`), React 19, React Native 0.81.x, Expo SDK 54 (New Architecture ON).

**Primary Dependencies**: `zustand` + `immer` (+ `zustand/middleware` persist) for client state; `@tanstack/react-query` + `@tanstack/query-async-storage-persister` for server state; `axios` (two clients) for HTTP; `zod` for env + response validation; `@react-native-async-storage/async-storage` behind `shared/platform/storage`; `i18next` for language; `expo-router` for the provider mount point.

**Storage**: AsyncStorage via the `PlatformStorage` abstraction (`shared/platform/storage.ts`), keyed: `kiddihub-auth`, `kiddihub-language`, `kiddihub-school-filters`, `kiddihub-query-cache`.

**Testing**: Optional. Unit-level checks for `isSessionValid()` boundaries, persist/rehydrate round-trips, and the logout purge; can use Jest + a mocked `platformStorage`. No tests are required to land this foundation.

**Target Platform**: Native iOS + Android only (no web). Dev-client builds via `expo prebuild`; never Expo Go.

**Project Type**: Mobile app (Expo Router) — single app tree, no separate backend in this repo.

**Performance Goals**: Cold-start session/preference rehydrate is non-blocking; UI gates on a hydration flag. Server reads de-duplicate within a 5-minute `staleTime`.

**Constraints**: Singletons (`callService`, `incomingCallService`, `socketService`) must read/write state with NO React in scope (`useXStore.getState()/setState()`). No `process.env` or hard-coded base URLs outside `lib/env.ts`. `any` requires inline justification.

**Scale/Scope**: 7 Zustand stores, 1 query client + persister, 2 axios clients, 1 env module, 1 storage abstraction. Roughly the 8 legacy slices' worth of state, minus the server cache that moves to React Query.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. This feature *is* the enforcement mechanism. The 700-line `conversationsSlice` normalized cache (`byId`/`bySchool`/`byConsultant`) is explicitly NOT ported into Zustand; it moves to React Query. Only ephemeral UI bits (`currentSchool`, `currentConsultant`, typing, draft) land in `chat-ui.store.ts`. Notification list → React Query; only the badge count → `notification-ui.store.ts`.
- **II. File-Based Routing via Expo Router** — PASS (N/A to data layer). No navigator trees added. The React Query `<PersistQueryClientProvider>` mounts in the root `app/_layout.tsx`; no route registry, no stored nav ref. The legacy `setNavigation`/`getNavigation`/`setDispatch` globals in `store/index.ts` are intentionally dropped.
- **III. Framework-Agnostic Singletons** — PASS. All stores are usable via `useXStore.getState()/setState()`; the axios clients read the auth store the same way; `clearQueryCache()` is a plain async function. No React or store-library types appear in service signatures. This is what lets headless push/VoIP launches read the session.
- **IV. Validated Config & Typed Boundaries** — PASS. Base URLs and consultant IDs flow through `lib/env.ts` (zod, fail-fast). Auth login response is zod-parsed in `api/auth.ts`. `strict` TS throughout.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS (N/A). This feature adds no native modules; AsyncStorage is the only native dependency and is already part of the scaffold.

No violations. Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/003-state-and-storage-foundation/
├── plan.md              # This file
├── spec.md              # WHAT/WHY (already written)
└── tasks.md             # Phased task list
```

(No `research.md` / `data-model.md` / `contracts/` needed — the legacy→V2 mapping is
small and captured inline below; the entity shapes already exist in the scaffold.)

### Source Code (repository root)

Files this feature owns (most already scaffolded — this plan finalizes/wires them):

```text
store/
├── index.ts                  # barrel; replaces legacy store/index.ts (configureStore)
├── auth.store.ts             # ← authSlice (persisted; isSessionValid())
├── call.store.ts             # ← callSlice (ephemeral)
├── chat-ui.store.ts          # ← conversationsSlice UI bits ONLY
├── notification-ui.store.ts  # ← notificationSlice badge ONLY
├── school-filters.store.ts   # ← schoolSlice selections (persisted)
├── language.store.ts         # ← languageSlice (persisted; drives i18next)
└── socket.store.ts           # ← socketSlice/socketMiddleware observable status

lib/
├── env.ts                    # zod-validated env; replaces @env + hard-coded URLs
├── storage.ts                # re-export of platformStorage
├── query-client.ts           # QueryClient + AsyncStorage persister + clearQueryCache()
└── i18n.ts                   # i18next instance (consumed by language.store)

api/
├── client.ts                 # main axios client (auth + UA headers, 401→logout)
├── noti-client.ts            # secondary axios client (auth header)
└── endpoints.ts              # URL path constants

shared/platform/
├── storage.ts                # PlatformStorage abstraction over AsyncStorage
└── device.ts                 # device identity helpers

app/
└── _layout.tsx               # mounts PersistQueryClientProvider + hydration gate (wiring task)
```

**Structure Decision**: Single Expo Router mobile app. State lives at repo root under
`store/`, `lib/`, `api/`, `shared/platform/` (per the established scaffold and the
`@/*` path alias). No `src/` indirection (the legacy `src/store`, `src/api` layout is
flattened to repo root in V2).

## Migration Mapping (legacy → V2)

Each of the 8 legacy reducers maps deterministically:

| Legacy (`mobileapp/src/store`) | V2 target | Notes |
|---|---|---|
| `slices/authSlice.ts` (`loginSuccess`/`logout`/`restoreToken`, manual `AsyncStorage.setItem('authData')`) | `store/auth.store.ts` | Manual AsyncStorage writes replaced by zustand `persist` (`name: 'kiddihub-auth'`, `partialize` token/tokenType/expiresAt/isAuthenticated). `restoreToken` validity check becomes `isSessionValid()` + `onRehydrateStorage` setting `isHydrated`. `expiresIn` dropped (only `expiresAt` is persisted). |
| `slices/callSlice.ts` | `store/call.store.ts` | 1:1 status machine; same `CallStatus`/`CallRole`/`CallPeer`. Not persisted. `setError` now also sets `status='ended'`. |
| `slices/conversationsSlice.ts` (715 lines: `byId`/`bySchool`/`byConsultant` + `currentSchool`/`currentConsultant`) | **split**: server cache → React Query (specs/006, specs/007); UI bits → `store/chat-ui.store.ts` | Only `currentSchool`, `currentConsultant`, typing, draft cross over. The normalized cache does NOT come here. This is the headline Principle-I fix. |
| `slices/notificationSlice.ts` (`items`/`pagination`/`loading`) | **split**: list → React Query; badge → `store/notification-ui.store.ts` | Only the derived `unreadCount` lives in Zustand. |
| `slices/schoolSlice.ts` (selections + seeded JSON metadata) | `store/school-filters.store.ts` (persisted) | `selectedCategory/Tuition/StudyProgram/ChildrenAge` → `ConsultantFilters`. Static reference data (`schoolCategory.json`, tuition/program/age lists) is constant metadata, not state — moves to a constants module, not the store. |
| `slices/languageSlice.ts` (`changeLanguage` → `i18next.changeLanguage`) | `store/language.store.ts` (persisted) | `setLanguage` calls `i18n.changeLanguage` then persists; default `'vi'`. |
| `slices/socketSlice.ts` + `store/socket.ts` (`socketMiddleware`) | `store/socket.store.ts` + `services/socketService` (specs/008) | Store holds only observable `status` + `joinedNodes`; the transport/middleware logic moves to the singleton service, out of scope here. |
| `store/index.ts` (`configureStore`, `setupListeners`, `setNavigation`/`setDispatch` globals) | `store/index.ts` (barrel) + `lib/query-client.ts` + `app/_layout.tsx` provider | No central store object; `setupListeners`/RTK middleware gone; nav globals dropped (Principle II uses `router` + `<Redirect>`). |
| `api/config.ts` (`createDynamicBaseQuery`, `prepareHeaders` token + UA, debug `fetchFn`) | `api/client.ts` request interceptor | `prepareHeaders` token logic → request interceptor reading `useAuthStore.getState()`; UA header ported (`KiddiHub-Mobile/2.0 (ReactNative)`); the temp debug `fetchFn` is dropped; `updateApiBaseUrl` replaced by static `env.apiUrl`. |
| `api/client.ts` (hard-coded `https://api.kiddihub.site/v2`) + `api/services/callApi.ts` (hard-coded noti URL) | `api/client.ts` (`env.apiUrl`) + `api/noti-client.ts` (`env.notiUrl`) | Hard-coded URLs replaced by validated env. 401→logout added to the main client. |

Server-cache details for conversations/messages/notifications (query keys, the
per-socket-event `setQueryData` surgery, optional persistence policy) are
deliberately deferred to specs/006 and specs/007; this foundation only provides the
shared `queryClient`, persister, 5-minute `staleTime`, and the `clearQueryCache()`
purge hook those features call.

## Remaining Wiring (not yet in scaffold)

1. **Provider mount + hydration gate** in `app/_layout.tsx`: wrap the tree in
   `PersistQueryClientProvider` (using `queryClient` + `queryPersister`), and hold
   rendering of the authenticated tree until `useAuthStore` reports `isHydrated`.
2. **Logout purge orchestration**: a single place (the auth store's `logout` or a
   thin `signOut()` helper) that calls `clearQueryCache()` so FR-012 is guaranteed
   on both manual logout and the interceptor's 401-driven logout. The auth store
   itself stays free of a hard import cycle on the query client (helper lives in
   `lib/` and is invoked by the logout call sites / interceptor).
3. **Static school metadata extraction**: move the legacy `schoolCategory.json` +
   tuition/program/age constants into `constants/` so `school-filters.store.ts`
   stays selection-only.
