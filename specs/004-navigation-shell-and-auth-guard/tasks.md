---

description: "Task list for 004-navigation-shell-and-auth-guard"
---

# Tasks: Navigation Shell and Auth Guard

**Input**: Design documents from `/specs/004-navigation-shell-and-auth-guard/`

**Prerequisites**: plan.md (required), spec.md (required for user stories)

**Tests**: OPTIONAL for this foundation shell — skipped except for one lightweight role-logic
check noted as optional. Primary verification is manual against the spec acceptance scenarios.

**Organization**: Grouped by user story. The scaffold already exists (see plan.md tree); most
tasks finalize wiring and contracts rather than create files from scratch.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 / US2 / US3 (or none for setup/foundational)
- All paths are real kiddihub-v2 paths relative to repo root.

## Path Conventions

- App routes: `app/...` (expo-router file-based)
- Hooks: `hooks/...`, Stores: `store/...`, Services: `services/...`, Config: `lib/...`, Types: `types/...`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the routing contract's prerequisites exist before wiring the shell.

- [ ] T001 Verify `UserRole = 'consultant' | 'parent'` is exported from `types/index.ts` and re-exported via `@/types`.
- [ ] T002 [P] Verify `env.consultantIds` (zod-validated, comma-split) is available from `lib/env.ts` and that no route/hook reads `process.env` directly.
- [ ] T003 [P] Verify `constants/colors.ts` exposes `colors.primary` (`#18AD4A`) used by the tab layouts.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The session/role primitives and root providers that every user story depends on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T004 Confirm `store/auth.store.ts` exposes `isHydrated`, `isSessionValid()`, `logout()`, and persists via `platformStorage` with `onRehydrateStorage` setting `isHydrated` — this is the gate's source of truth (FR-002, FR-005).
- [ ] T005 [P] Confirm `hooks/useUserProfile.ts` returns the profile via React Query (`['user','profile']`, `enabled: isAuthenticated`) so role derives from server state, not zustand (Principle I).
- [ ] T006 Implement role logic in `hooks/useRole.ts`: derive `'consultant'` when `env.consultantIds.includes(String(profile.id))`, else `'parent'`; default `'parent'` while profile is undefined (FR-006, FR-007, FR-008). Ports legacy `isUserConsultant`.
- [ ] T007 Finalize root providers + hydration gate in `app/_layout.tsx`: module-scope `import '@/services/backgroundCallHandler'`; `SplashScreen.preventAutoHideAsync()`; render `null` until `useAuthStore(s => s.isHydrated)`, then `hideAsync()`; wrap with GestureHandlerRootView → KeyboardProvider → SafeAreaProvider → QueryClientProvider → PaperProvider; mount `useSocketLifecycle()`, `useCallBootstrap()`, `usePushNavigation()` (FR-002, Principle III).

**Checkpoint**: Session validity, role, providers, and the splash gate are all in place.

---

## Phase 3: User Story 1 - Land on the right starting place (Priority: P1) 🎯 MVP

**Goal**: Unauthenticated → login; authenticated parent → Messages; consultant → Inbox; with
no flash of the wrong area, and sign-out/expiry returns to login.

**Independent Test**: Launch with (a) no session, (b) valid parent session, (c) valid
consultant session; confirm landing destination in each; then sign out and confirm return to login.

### Implementation for User Story 1

- [ ] T008 [US1] Finalize the signed-in guard in `app/(app)/_layout.tsx`: `if (!useAuthStore(s => s.isSessionValid())) return <Redirect href="/(auth)/login" />`; branch the `Stack` on `useRole()` to declare `(consultant)` vs `(parent)` (FR-001, FR-003, FR-006, FR-015).
- [ ] T009 [P] [US1] Finalize the auth group in `app/(auth)/_layout.tsx`: redirect to `/(app)/home` when `isSessionValid()`; otherwise render the `Stack` (FR-004).
- [ ] T010 [P] [US1] Finalize the landing redirect in `app/(app)/home.tsx`: `<Redirect>` to `/(app)/(consultant)/inbox` or `/(app)/(parent)/messages` based on `useRole()` (FR-006).
- [ ] T011 [P] [US1] Confirm parent tab layout `app/(app)/(parent)/_layout.tsx` declares `messages`, `notifications`, `account` tabs (FR-009).
- [ ] T012 [P] [US1] Confirm consultant tab layout `app/(app)/(consultant)/_layout.tsx` declares `inbox`, `notifications`, `account` tabs (FR-009).
- [ ] T013 [P] [US1] Ensure placeholder leaves render without error: `app/(auth)/login.tsx`, `app/(app)/(parent)/{messages,notifications,account}.tsx`, `app/(app)/(consultant)/{inbox,notifications,account}.tsx`.
- [ ] T014 [US1] Manually verify the three launch states + sign-out return-to-login with no visible flash of the wrong area (SC-001, SC-002, SC-005).

**Checkpoint**: The gate + role landing works end-to-end — this is the MVP shell.

---

## Phase 4: User Story 2 - Call presented fullscreen over everything (Priority: P2)

**Goal**: The call destination presents fullscreen over any area with the back/dismiss gesture
disabled, including from a cold-launch push.

**Independent Test**: Navigate to the call destination from a signed-in screen; confirm
fullscreen overlay and that the back/swipe gesture does not dismiss it.

### Implementation for User Story 2

- [ ] T015 [US2] Confirm the root `Stack` in `app/_layout.tsx` declares `<Stack.Screen name="call/[callId]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />` so the route is hoisted to root and layers over `(auth)`/`(app)` (FR-010, FR-011).
- [ ] T016 [P] [US2] Confirm `app/call/[callId].tsx` renders the placeholder full-bleed (root layout owns the presentation options; the screen does not re-declare them).
- [ ] T017 [US2] Manually verify the call route presents fullscreen over a signed-in screen and resists the back/dismiss gesture (SC-003).

**Checkpoint**: Call presentation behaviour is correct independent of US3 deep-link wiring.

---

## Phase 5: User Story 3 - Deep links resolve with typed parameters (Priority: P3)

**Goal**: `chat/[conversationId]`, `report/[conversationId]`, `call/[callId]` resolve with
typed/validated params; malformed ids fall back to not-found.

**Independent Test**: Open each deep link and confirm the matching destination receives the
correct identifier; open a malformed link and confirm the not-found fallback.

### Implementation for User Story 3

- [ ] T018 [P] [US3] Finalize `app/(app)/chat/[conversationId].tsx`: read `useLocalSearchParams<{ conversationId: string; nodeType?: string }>()`; zod-validate `conversationId` (non-empty) and redirect to `+not-found` when missing/malformed (FR-012, FR-013).
- [ ] T019 [P] [US3] Finalize `app/(app)/report/[conversationId].tsx`: read `useLocalSearchParams<{ conversationId: string }>()`; zod-validate and fall back to not-found when invalid (FR-012, FR-013).
- [ ] T020 [P] [US3] Finalize `app/call/[callId].tsx` params: read `useLocalSearchParams<{ callId: string; role?: 'caller' | 'callee' }>()`; zod-validate `callId` and the `role` enum (FR-012, FR-013).
- [ ] T021 [P] [US3] Confirm `app/+not-found.tsx` renders an unmatched-path fallback with a `Link` back to `/(app)/home` (FR-014).
- [ ] T022 [US3] Manually verify each deep link resolves to its destination with the right id (and node-type/role hint) and that a malformed id resolves to not-found (SC-004).

**Checkpoint**: All three deep-link types and the not-found fallback behave per spec.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Remove legacy patterns and confirm constitution compliance.

- [ ] T023 [P] Confirm there is no stored navigation ref or central route registry anywhere; imperative navigation in `hooks/usePushNavigation.ts` and `services/*` uses the global `router` only (Principle II, FR-016).
- [ ] T024 [P] Confirm `useRole()` is the single role source consumed by both `app/(app)/_layout.tsx` and `hooks/usePushNavigation.ts` so the guard and deep-link routing cannot disagree (FR-007).
- [ ] T025 [P] (OPTIONAL) Add a unit check for `useRole` mapping (consultant id → 'consultant', other → 'parent', undefined profile → 'parent') if test infra is present.
- [ ] T026 Run typecheck/lint (strict, no `any`) across the touched `app/`, `hooks/`, `store/` files and confirm a clean dev-client launch on iOS and Android.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories.
- **User Stories (Phase 3–5)**: All depend on Foundational. US1 is the MVP; US2 and US3 each
  depend only on the root layout from Phase 2 and can proceed independently after US1's shell exists.
- **Polish (Phase 6)**: After the desired user stories are complete.

### User Story Dependencies

- **US1 (P1)**: Depends only on Foundational. Delivers the standalone MVP shell.
- **US2 (P2)**: Depends on the root layout (Phase 2); independently testable once the shell renders.
- **US3 (P3)**: Depends on the route files existing; independently testable; `call/[callId]`
  param work (T020) coordinates with US2's same file (T015/T016) — sequence within that file.

### Within Each User Story

- Layouts/guards before the placeholder leaves they gate.
- Param validation before manual deep-link verification.
- Story complete before moving to the next priority.

### Parallel Opportunities

- T002, T003 (Setup) run in parallel.
- In US1: T009, T010, T011, T012, T013 are different files and run in parallel after T008.
- In US3: T018, T019, T020, T021 are different files and run in parallel.
- In Polish: T023, T024, T025 run in parallel.

---

## Parallel Example: User Story 1

```bash
# After T008 (the (app) guard) lands, run these together:
Task: "Finalize auth group redirect in app/(auth)/_layout.tsx"          # T009
Task: "Finalize landing redirect in app/(app)/home.tsx"                 # T010
Task: "Confirm parent tabs in app/(app)/(parent)/_layout.tsx"           # T011
Task: "Confirm consultant tabs in app/(app)/(consultant)/_layout.tsx"   # T012
Task: "Ensure placeholder leaves render in (auth)/(parent)/(consultant)"# T013
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 Setup → 2. Phase 2 Foundational (CRITICAL) → 3. Phase 3 US1 →
4. STOP and validate the three launch states + sign-out → 5. Demo the shell.

### Incremental Delivery

1. Setup + Foundational → shell foundation ready.
2. US1 → gate + role landing (MVP) → validate → demo.
3. US2 → fullscreen call presentation → validate → demo.
4. US3 → typed deep links + not-found → validate → demo.

---

## Notes

- [P] tasks = different files, no dependencies.
- Many tasks are "confirm/finalize" because the scaffold already exists (see plan.md tree);
  treat each as: make the file match the spec contract, then verify.
- Real screen contents (login form, message lists, chat, report, call UI, notifications,
  account) are out of scope here and delivered by specs 002/005/006/009/013.
- Verify a clean dev-client launch on both iOS and Android; never target Expo Go.
