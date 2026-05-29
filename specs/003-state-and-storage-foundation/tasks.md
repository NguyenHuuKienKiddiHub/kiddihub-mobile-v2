---
description: "Task list for State & Storage Foundation"
---

# Tasks: State & Storage Foundation

**Input**: Design documents from `/specs/003-state-and-storage-foundation/`

**Prerequisites**: plan.md (required), spec.md (required for user stories)

**Tests**: OPTIONAL. This foundation lands without tests; a few targeted unit checks
are listed in Polish as opt-in value (session-validity boundaries, rehydrate
round-trip, logout purge).

**Organization**: Tasks are grouped by user story. Most foundation files already
exist in the scaffold; tasks are "verify/finalize" where scaffolded and "create" only
where genuinely missing (provider mount, logout purge orchestration, metadata
extraction).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 / US2 / US3 (or Setup/Foundational/Polish)
- File paths are real kiddihub-v2 repo-root paths.

## Path Conventions

- Repo root: `store/`, `lib/`, `api/`, `shared/platform/`, `app/`, `constants/`.
- Path alias `@/*` → repo root.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the scaffold the data layer depends on is in place.

- [ ] T001 Verify `shared/platform/storage.ts` exposes `PlatformStorage` + `platformStorage` over AsyncStorage, and `lib/storage.ts` re-exports it. Confirm no call site imports `@react-native-async-storage/async-storage` directly.
- [ ] T002 [P] Verify `lib/env.ts` zod-validates `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_NOTI_URL`, `EXPO_PUBLIC_CONSULTANT_IDS` and fails fast; confirm no `process.env` reads or hard-coded base URLs exist elsewhere in `api/` or `store/`.
- [ ] T003 [P] Verify `lib/i18n.ts` exports the i18next instance consumed by `store/language.store.ts`.
- [ ] T004 [P] Confirm `tsconfig` `strict` is on and the `@/*` alias resolves for `store`, `lib`, `api`, `shared`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared backbone every story below relies on. MUST complete first.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T005 Finalize the Zustand barrel `store/index.ts`: export all 7 stores + their public types; ensure the legacy `setNavigation`/`getNavigation`/`setDispatch` globals are NOT reintroduced.
- [ ] T006 [P] Finalize `lib/query-client.ts`: single `queryClient` with `staleTime: 5 * 60 * 1000`, `retry: 2`, `refetchOnWindowFocus: false`; `queryPersister` over `platformStorage` keyed `kiddihub-query-cache`; export async `clearQueryCache()` that calls `queryClient.clear()` and removes the persisted key.
- [ ] T007 [P] Finalize `api/endpoints.ts` URL path constants (auth/user/conversations/notifications/report on main API; call/voip on noti).
- [ ] T008 Mount the data layer in `app/_layout.tsx`: wrap the tree in `PersistQueryClientProvider` using `queryClient` + `queryPersister`. (Provider only here; the hydration gate is T011 in US1.)

**Checkpoint**: Storage abstraction, env, query client + persister, axios endpoint constants, and the provider mount exist — stories can begin.

---

## Phase 3: User Story 1 - Session & preferences survive restart (Priority: P1) 🎯 MVP

**Goal**: Session, language, and filters persist across restarts; expired sessions report invalid; readable headless.

**Independent Test**: Sign in, switch language, set a filter, fully terminate and relaunch — session valid, language + filter restored; force an expiry timestamp in the past and confirm `isSessionValid()` returns false.

### Implementation for User Story 1

- [ ] T009 [P] [US1] Finalize `store/auth.store.ts`: `persist` (`name: 'kiddihub-auth'`) over `platformStorage`; `partialize` token/tokenType/expiresAt/isAuthenticated; `loginSuccess`/`logout`; `isSessionValid()` returning false when no token or `Date.now() >= expiresAt`; `onRehydrateStorage` setting `isHydrated`. Confirm it ports `authSlice` semantics without the manual `AsyncStorage.setItem('authData')` writes.
- [ ] T010 [P] [US1] Finalize `store/language.store.ts`: `persist` (`name: 'kiddihub-language'`); default `'vi'`; `setLanguage` calls `i18n.changeLanguage` then persists. Ports `languageSlice`.
- [ ] T011 [P] [US1] Finalize `store/school-filters.store.ts`: `persist` (`name: 'kiddihub-school-filters'`); `ConsultantFilters` (categoryId/studyProgramId/tuitionValue/childrenAge); `setFilters` (merge) + `clearFilters`. Ports `schoolSlice` selections only.
- [ ] T012 [US1] Add the hydration gate in `app/_layout.tsx`: hold the authenticated tree until `useAuthStore.getState().isHydrated` (and language store rehydrated) so headless/cold launches read a settled session before routing decisions.
- [ ] T013 [P] [US1] Extract static school reference metadata (legacy `schoolCategory.json` + tuition/program/children-age lists) into `constants/school-metadata.ts` so the store stays selection-only.

**Checkpoint**: A relaunch restores session, language, and filters; expiry is evaluated correctly; nothing crashes on missing/corrupt stored values.

---

## Phase 4: User Story 2 - Server data fetched once, reused, authorized (Priority: P2)

**Goal**: Requests carry session auth + an accepted application identity; same data within 5 min served from cache; 401 signs out.

**Independent Test**: With a valid session, read the same data from two screens within 5 min — second read is cache-served (no network); inspect an outgoing request for `Authorization` + `User-Agent`; force a 401 and confirm sign-out.

### Implementation for User Story 2

- [ ] T014 [US2] Finalize `api/client.ts` (main, `baseURL: env.apiUrl`): request interceptor injects `Authorization: ${tokenType ?? 'Bearer'} ${token}` from `useAuthStore.getState()`; static `User-Agent` header to pass Cloudflare bot protection; response interceptor calls logout on `401`. Confirm it replaces `api/config.ts` `prepareHeaders` + hard-coded URL and drops the temp debug `fetchFn`.
- [ ] T015 [P] [US2] Finalize `api/noti-client.ts` (secondary, `baseURL: env.notiUrl`): request interceptor injects the same `Authorization`. Replaces the hard-coded noti URL from legacy `callApi.ts`.
- [ ] T016 [US2] Confirm the 5-minute `staleTime` from T006 governs reuse and that nothing in `store/` caches server lists (Principle I guard). Cross-reference specs/006 + specs/007 for the actual query keys/`setQueryData` surgery (out of scope here).

**Checkpoint**: Authorized, de-duplicated reads work; 401 cleanly signs out; both clients pull base URLs from validated env.

---

## Phase 5: User Story 3 - Sign-out leaves no trace (Priority: P3)

**Goal**: Manual logout AND expiry-driven (401) logout both purge the server cache from memory and durable storage.

**Independent Test**: Sign in as A, load data, sign out, sign in as B — none of A's data is visible and the persisted query cache key is gone.

### Implementation for User Story 3

- [ ] T017 [US3] Add a single `signOut()` orchestration in `lib/` (or fold into the auth `logout` call path) that clears the auth session AND awaits `clearQueryCache()` (memory + `kiddihub-query-cache` key). Avoid an import cycle: the query-cache purge is invoked from the logout call sites / interceptor, not imported inside `auth.store.ts`.
- [ ] T018 [US3] Wire BOTH logout paths to the purge: the manual logout action and the `api/client.ts` 401 response interceptor (T014) must route through the same `signOut()` so FR-012 holds in both cases.
- [ ] T019 [P] [US3] Verify in-flight requests cannot repopulate the cache for a signed-out user (cache cleared after session cleared; any late response either 401s or writes to an already-cleared/again-cleared cache).

**Checkpoint**: All three stories independently functional; no cross-user leakage.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Optional hardening; opt-in tests only where they buy confidence.

- [ ] T020 [P] Audit ephemeral stores `store/call.store.ts`, `store/chat-ui.store.ts`, `store/notification-ui.store.ts`, `store/socket.store.ts`: confirm they hold ONLY ephemeral UI/connection state (no persistence, no server lists) — the conversationsSlice/notificationSlice split is honored.
- [ ] T021 Confirm graceful degradation: corrupt/missing values for `kiddihub-auth`, `kiddihub-language`, `kiddihub-school-filters` fall back to defaults without crashing (FR-016 / SC-008).
- [ ] T022 [P] (Optional test) Unit-test `isSessionValid()` boundaries (no token; expiry just past; expiry in future; missing expiry).
- [ ] T023 [P] (Optional test) Unit-test persist→rehydrate round-trip for auth/language/filters using a mocked `platformStorage`.
- [ ] T024 [P] (Optional test) Unit-test `clearQueryCache()` empties the client and removes the persisted key.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: after Setup. BLOCKS all stories (provides query client, env, storage, endpoints, provider mount).
- **User Stories (Phase 3+)**: after Foundational. US1 → US2 → US3 in priority order; US2 and US3 build on the auth store from US1.
- **Polish (Phase 6)**: after the desired stories.

### User Story Dependencies

- **US1 (P1)**: depends only on Foundational. Delivers the MVP (persistent session/prefs + validity).
- **US2 (P2)**: depends on the auth store (US1, T009) for the `Authorization` injection and the 401→logout path.
- **US3 (P3)**: depends on US1 (session clear) + US2 (the 401 interceptor and the query cache to purge).

### Within Each User Story

- Stores/clients (independent files) marked [P] run in parallel.
- `app/_layout.tsx` edits (T008, T012) are sequential — same file.
- `api/client.ts` (T014) precedes the 401 wiring (T018) and the in-flight check (T019).

### Parallel Opportunities

- Setup: T002, T003, T004 in parallel.
- Foundational: T006, T007 in parallel (T005, T008 touch distinct files too).
- US1: T009, T010, T011, T013 in parallel (all distinct files); T012 after, edits `_layout.tsx`.
- US2: T015 parallel to T014's interceptor logic where files differ.
- Polish: T020, T022, T023, T024 in parallel.

---

## Parallel Example: User Story 1

```text
# Launch the persisted-store finalizations together (distinct files):
Task: "Finalize store/auth.store.ts (persist + isSessionValid + isHydrated)"
Task: "Finalize store/language.store.ts (persist + i18n.changeLanguage)"
Task: "Finalize store/school-filters.store.ts (persist + setFilters/clearFilters)"
Task: "Extract constants/school-metadata.ts from legacy schoolCategory.json"
# Then (sequential, same file): add hydration gate in app/_layout.tsx
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 Setup → 2. Phase 2 Foundational → 3. Phase 3 US1 →
4. STOP & VALIDATE: terminate/relaunch restores session + prefs; expired session reports invalid.

### Incremental Delivery

1. Setup + Foundational → backbone ready.
2. US1 → persistent session/preferences (MVP).
3. US2 → authorized, cached, bot-safe network access + 401 sign-out.
4. US3 → logout purge / no cross-user leakage.

---

## Notes

- [P] = different files, no dependencies. [Story] maps each task to US1/US2/US3.
- Server lists/messages are NOT in scope — they belong to specs/006 + specs/007 (React Query). This foundation only provides the shared `queryClient`, persister, `staleTime`, and `clearQueryCache()` hook.
- Most files already exist in the scaffold; "finalize/verify" tasks reconcile them to spec and Constitution Principle I rather than re-creating them.
- Commit after each logical group; stop at any checkpoint to validate a story independently.
