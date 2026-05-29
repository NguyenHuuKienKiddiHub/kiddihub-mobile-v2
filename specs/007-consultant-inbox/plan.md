# Implementation Plan: Consultant Inbox

**Branch**: `007-consultant-inbox` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-consultant-inbox/spec.md`

## Summary

Build the V2 consultant inbox: a filtered, paginated, live-updating list of incoming
care-request conversations. The list is server state served by the noti backend
(`/conversation/consultants/:userId` with `page/perPage` + `schoolCategoryId/studyProgram/
minTuition/maxTuition/childrenFrom/childrenTo` filters), so it lives in TanStack React Query as
an `useInfiniteQuery` keyed by the filter args (mirroring the legacy RTK `serializeQueryArgs`
key). Filter selections are client/UI state in the existing `store/school-filters.store.ts`.
Live `updateConsultantConversation` socket events mutate the cache directly via
`queryClient.setQueryData` — porting the legacy `updateConsultantConversationFromSocket`
splice/unshift/sort reducer into a pure cache transform — never a parallel store. Tapping an
item navigates to the shared chat detail route (`app/(app)/chat/[conversationId].tsx`, owned by
spec 006) with `nodeType: 'consultants'`. This replaces the legacy `ConversationConsultantScreen`
+ `conversationConsultantService` (RTK Query) + the `byConsultant`/`updateConsultantConversation
FromSocket`/`addConsultantConversations` reducers in `conversationsSlice`.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x

**Primary Dependencies**: Expo SDK 54 (dev-client, New Architecture), `expo-router` (typed
routes), `@tanstack/react-query` (`useInfiniteQuery` + `queryClient.setQueryData`), `zustand` +
`immer` (+ `persist` via `platformStorage`, for filters), `axios` (the `notiClient` against
`env.notiUrl`), `react-hook-form` + `zod` (filter param validation / response boundary parsing),
`socket.io-client` (via the `socketService` singleton), `react-native-paper` (MD3, primary
`#18AD4A`, Nunito), `i18next` (vi/en)

**Storage**: Inbox list = React Query cache (with the AsyncStorage persister from spec 003).
Filter selections = `store/school-filters.store.ts` persisted (`kiddihub-school-filters`) via
`platformStorage`. No server lists stored in Zustand.

**Testing**: Manual acceptance per spec scenarios on iOS + Android dev-client; unit-level checks
for the cache transform (`upsertConsultantConversationInCache`: insert/move-to-top/merge/sort/
dedupe across `InfiniteData` pages) and for the response zod schema.

**Target Platform**: iOS + Android only (no web)

**Project Type**: Mobile (Expo Router app + api/hooks/services/store layers in repo root)

**Performance Goals**: Inbox visible and ordered < 2s (SC-001); filter change < 2s (SC-002); next
page < 1s (SC-003); live insert/move reflected < 1s (SC-004).

**Constraints**: 0 visible duplicates across pagination + live events (SC-005); per-filter cache
isolation so changing filters never mixes criteria (FR-006, FR-016); filters persist across the
session (FR-015, SC-007); marking read on open must not be clobbered by a concurrent live update.

**Scale/Scope**: One screen (`(consultant)/inbox.tsx`), ~2 presentational components (filter
header + item), one `useInfiniteQuery` hook, one socket-binding hook, one cache-transform util,
a noti fetcher + zod schema, reference data in `constants/`, and reuse of the existing
`school-filters.store` and the spec-006 chat route. No native modules added.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server state vs client state (NON-NEGOTIABLE)**: PASS. The inbox list (server data) lives
  ONLY in React Query (`useInfiniteQuery`). Filter selections (UI/session) live ONLY in
  `store/school-filters.store.ts`. The live socket update mutates the query cache via
  `queryClient.setQueryData`, not a parallel store — exactly the pattern the constitution mandates
  to retire the legacy 700-line `conversationsSlice` normalized cache.
- **II. File-based routing via Expo Router**: PASS. The inbox is the file
  `app/(app)/(consultant)/inbox.tsx`; opening a request uses the global `router` to push the typed
  shared route `app/(app)/chat/[conversationId].tsx` with `{ conversationId, nodeType:
  'consultants' }`. No navigator tree, no route registry, no stored nav ref. The route params are
  validated with zod where they drive behavior (`nodeType` ∈ `'schools' | 'consultants'`).
- **III. Framework-agnostic singletons**: PASS. The inbox consumes `socketService` (the kept
  singleton) by registering a callback that forwards `updateConsultantConversation` payloads into
  `queryClient.setQueryData`; the binding lives in a React hook, and `socketService` keeps no
  React/Query coupling in its signature (it reads/writes Zustand via `getState()` and exposes
  callback setters, per spec 008).
- **IV. Validated config & typed boundaries**: PASS. The base URL comes from `env.notiUrl` via the
  `notiClient` (no `@env`, no hard-coded URL — the legacy `NOTI_URL` import is removed). The list
  response and socket payload are parsed/validated with zod at the boundary before entering the
  cache. `strict` on; no unjustified `any` (the legacy `data: any[]` items become typed entities).
- **V. Native modules behind config plugins; dev-client only**: PASS. No native module is added or
  touched by this feature.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/007-consultant-inbox/
├── plan.md              # This file (HOW)
├── spec.md              # WHAT/WHY
├── research.md          # Phase 0: filter-keyed cache design; byConsultant pagination → useInfiniteQuery
└── data-model.md        # Phase 1: reducer → setQueryData mapping; entities for item + filter args
```

### Source Code (repository root)

```text
app/(app)/
├── (consultant)/
│   └── inbox.tsx                 # IMPLEMENT — screen: filter header + list; wires useConsultantConversations + live binding (replaces placeholder)
└── chat/
    └── [conversationId].tsx      # REUSE (spec 006) — push with { conversationId, nodeType:'consultants' }

components/consultant/            # ADD — presentational only
├── ConsultantInboxHeader.tsx     # ports ConsultantHeader: category/program/tuition/age dropdowns → school-filters.store
└── ConsultantConversationItem.tsx# ports ConsultantConversationItem: visitor + schoolCareRequest chips, unread dot

hooks/
├── useConsultantConversations.ts # ADD — useInfiniteQuery keyed by (userId + filter args); getNextPageParam from pagination
└── useConsultantInboxSocket.ts   # ADD — registers socketService consultant-conversation callback → setQueryData

api/
├── conversations.ts              # ADD/EXTEND — fetchConsultantConversations(notiClient) + zod schemas
└── endpoints.ts                  # EXTEND — conversations.byConsultant already present; add :userId/query helper if needed

lib/
└── consultant-inbox-cache.ts     # ADD — pure cache transforms: upsertConsultantConversationInCache, markRead (port of updateConsultantConversationFromSocket)

store/
└── school-filters.store.ts       # REUSE — ConsultantFilters selections (persisted)

constants/
└── school-reference.ts           # ADD — tuitions, studyPrograms, childrenAges, schoolCategories (port config/school.ts + schoolCategory.json)

services/
└── socketService.ts              # REUSE (spec 008) — emits consultant-conversation callback + seenMessage
```

**Structure Decision**: Mobile Expo Router project at repo root. This feature implements the
existing `app/(app)/(consultant)/inbox.tsx` placeholder and adds the two presentational components,
the infinite-query hook, the socket-binding hook, the pure cache-transform util, the noti fetcher
+ zod schemas, and the ported reference data. It reuses the existing `school-filters.store`, the
`notiClient`, and the spec-006 chat route as the open-thread target.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `screens/ConversationConsultantScreen.tsx` (`useState` page + 4 filter states, `useFocusEffect` refetch, `useEffect`→`dispatch(addConsultantConversations)`) | `app/(app)/(consultant)/inbox.tsx` | All page/filter `useState` → derived from `school-filters.store` + `useInfiniteQuery` state. No manual store sync; the query IS the source. |
| `api/services/conversationConsultantService.ts` `getConversationsByConsultant` (RTK Query) | `api/conversations.ts fetchConsultantConversations()` + `hooks/useConsultantConversations` (`useInfiniteQuery`) | One paginated fetch function over `notiClient`; pages assembled by React Query, not RTK `merge`. |
| `serializeQueryArgs` (`userId,page,perPage,schoolCategoryId,studyProgram,minTuition,maxTuition,childrenFrom,childrenTo`) | React Query `queryKey: ['consultant-conversations', userId, filterArgs]` | The serialized arg object becomes the query key (page is the pageParam, excluded from the key). Per-filter isolation = per-key cache (FR-016). |
| RTK `merge` (page===1 ? newItems : append `data`) | `useInfiniteQuery` `getNextPageParam` + flatMap of `pages` | Append/replace handled by React Query's page model; first page = page 1, next = pagination-driven. |
| `NOTI_URL` from `@env` + template URL | `notiClient` (`baseURL = env.notiUrl`) + `endpoints.conversations.byConsultant` | Principle IV: validated config, no `@env`, no hard-coded URL. |
| `conversationsSlice.byConsultant[userId]` (normalized list + pagination) | React Query cache entry for the key | Per Principle I, server lists leave Zustand entirely. |
| `addConsultantConversations` reducer (page===1 replace, else dedupe-append, set pagination) | `useInfiniteQuery` natural paging + `select`/flatten with id-dedupe | Dedup-by-id preserved when flattening pages (FR-007, SC-005). |
| `updateConsultantConversationFromSocket` reducer (findIndex → merge non-null → splice + unshift → sort; else build new item → unshift → sort) | `lib/consultant-inbox-cache.ts upsertConsultantConversationInCache(queryClient, key, payload)` invoked from `hooks/useConsultantInboxSocket` | Same splice/unshift/sort/merge semantics, expressed as an immutable transform over `InfiniteData.pages` and written with `queryClient.setQueryData` (FR-011..FR-013). |
| `socketService.setConsultantConversationCallback(cb)` (cb only logged in legacy; real update was a separate dispatch) | `hooks/useConsultantInboxSocket` sets the callback to apply the cache transform | The callback now actually performs the move-to-top/insert that the legacy reducer did via dispatch. |
| `socketJoinNode('consultants', userId)` dispatched on focus/appstate/reconnect | `socketService.joinNode('consultants', userId)` from the inbox/socket hook (or `useSocketLifecycle`) | Join is a singleton method, not a Redux thunk. |
| `handleConversationPress`: `socketService.seenMessage(item.id)` + optimistic `dispatch(update…FromSocket{status:1})` + `navigation.navigate('Chat',{conversationId,nodeType:'consultants',schoolCareRequest})` | `socketService.seenMessage(id)` + `markRead` cache transform + `router.push('/chat/[conversationId]', { conversationId, nodeType:'consultants' })` | `schoolCareRequest` no longer passed as a nav param (it lives in cache/detail fetch); read-clear is a cache transform (FR-010). |
| `ConsultantHeader.tsx` (4 dropdowns, internal `useState` mirroring props, `onXChange` callbacks) | `components/consultant/ConsultantInboxHeader.tsx` reading/writing `school-filters.store` | Drop the internal mirror state; the store is the single source. Selecting/clearing a filter is a `setFilters` call (FR-005, FR-015). |
| `ConsultantConversationItem.tsx` (`getCategoryName/getStudyProgramName/getLocationName/formatPriceRange/formatChildrenAge` over `schoolCareRequest`) | `components/consultant/ConsultantConversationItem.tsx` (same display logic) | Reference lookups read `constants/school-reference.ts`; same place→district→province precedence and tuition/age range matching (FR-004). |
| `config/school.ts` (`tuitions`, `studyPrograms`, `childreAges`) + `store/schoolCategory.json` | `constants/school-reference.ts` | Centralized typed reference data; filter `value.min/max` → `minTuition/maxTuition` & `childrenFrom/childrenTo` mapping preserved. |
| `data: any[]` items / untyped `schoolCareRequest` | zod-parsed `ConsultantConversation` + `SchoolCareRequest` entities | Principle IV typed boundary; `any` eliminated. |

### Flow (post-migration)

1. The inbox resolves the consultant `userId` (from the auth/profile feature). Until resolved, it
   shows a loading state and does not query (FR-014).
2. `useConsultantConversations(userId, filters)` builds `filterArgs` from `school-filters.store`
   (tuition id → `minTuition/maxTuition`, child-age id → `childrenFrom/childrenTo`, category/program
   ids) and runs `useInfiniteQuery` keyed by `['consultant-conversations', userId, filterArgs]`.
   `getNextPageParam` returns `page+1` while `page < totalPages`, else `undefined` (FR-002, FR-007).
3. The screen flattens `data.pages[*].data` (id-deduped) and renders the list newest-first; pull-to
   -refresh re-fetches page 1 for the current key (FR-008). Empty/loading states are distinct (FR-014).
4. `useConsultantInboxSocket(userId)` joins the consultant node and registers the
   `consultant-conversation` callback; each payload is zod-parsed then passed to
   `upsertConsultantConversationInCache(queryClient, key, payload)`, which finds the item across
   pages, merges non-null fields (incl. `visitor`/`schoolCareRequest`), splices it out, unshifts it
   onto page 0, and re-sorts by `updatedAt` desc — or inserts a new item at the top if absent
   (FR-011..FR-013, FR-012, SC-004/SC-005).
5. Selecting/clearing a filter calls `school-filters.store.setFilters`, which changes the query key,
   so React Query loads a fresh page-1 list for the new criteria with zero cross-filter bleed
   (FR-006, FR-016, SC-002). Filters persist across the session (FR-015, SC-007).
6. Tapping an item calls `socketService.seenMessage(id)`, applies the `markRead` cache transform
   (status→read, clears the unread dot), and `router.push`es the shared chat route with
   `nodeType:'consultants'` (FR-009, FR-010, SC-006).
7. On reconnect (via `useSocketLifecycle`/app-state), the node is re-joined and the active key is
   invalidated/refetched so missed updates are reflected without duplicates.
</content>
