# Research: Consultant Inbox

Phase 0 design notes. Focus: (1) the filter-keyed cache design, and (2) how the legacy
`byConsultant` pagination + RTK `merge`/`serializeQueryArgs` map onto `useInfiniteQuery` +
`queryClient.setQueryData`.

## 1. Legacy behavior (ground truth)

### Fetch + cache key (RTK Query)
`api/services/conversationConsultantService.ts` defines `getConversationsByConsultant` with args
`{ userId, page=1, perPage=10, schoolCategoryId, studyProgram, minTuition, maxTuition, childrenTo,
childrenFrom }`. Two RTK mechanisms matter:

- **`serializeQueryArgs`** returns an object of ALL nine args (incl. `page`/`perPage`). This is the
  RTK cache key — it determines what counts as "the same cached query."
- **`merge(currentCache, newItems, { arg: { page } })`**: `page === 1` ⇒ replace with `newItems`;
  otherwise append `newItems.data` onto `currentCache.data`. So pagination accumulates `.data` in a
  single cache entry, replaced whenever page resets to 1.

Response shape: `{ data: ConversationItem[], pagination: { total, page, perPage, totalPages } }`.

### Redux mirror (`conversationsSlice`, to be removed)
The screen copies API data into `byConsultant[userId]` via two reducers:

- **`addConsultantConversations`**: `page === 1` ⇒ `data = conversations`; else dedupe by `id` and
  push the new ones; store `pagination`. (Pure pagination accumulation, same as RTK `merge`.)
- **`updateConsultantConversationFromSocket`**: the live transform. `findIndex(conv.id ==
  conversationId)`:
  - **found** ⇒ build `updates` from only non-null payload fields (`lastestMessage`, `status`,
    `updatedAt`←`sentAt`, `visitorId`←`senderId`, `phone`, and a **shallow merge** of `visitor` and
    of `schoolCareRequest`), apply, then `splice(index,1)` + `unshift(updated)` → **move to top**.
  - **absent** ⇒ construct a new `ConversationItem` (`node:'consultants'`, `nodeId:userId`,
    `adviserId:userId`, `updatedAt: sentAt || Date.now()`, plus optional `visitor`/`schoolCareRequest`)
    and `unshift` it.
  - finally `data.sort((a,b) => b.updatedAt - a.updatedAt)` (newest first).

### Screen state (`ConversationConsultantScreen`, to be removed)
Hand-rolled: `page` `useState`, four filter `useState`s, `getTuitionRange()` (tuition id →
`min/maxTuition`), `getChildrenAgeRange()` (age id → `childrenFrom/childrenTo`), `useFocusEffect`
refetch, a `useEffect` mirroring `apiData`→Redux, four `useEffect`s resetting `page=1` on any filter
change, `loadMore` gated by `page < totalPages`, and `handleConversationPress` (seen + optimistic
read + `navigate('Chat', { nodeType:'consultants' })`).

## 2. V2 mapping decisions

### Decision A — query key = the serialized filter args (minus page)
**Choice**: `queryKey: ['consultant-conversations', userId, filterArgs]` where `filterArgs =
{ schoolCategoryId, studyProgram, minTuition, maxTuition, childrenFrom, childrenTo, perPage }`.
`page` is NOT in the key; it is the `useInfiniteQuery` `pageParam`.

**Why**: This directly ports RTK's `serializeQueryArgs` intent. In RTK, page was in the serialized
key but `merge` collapsed pages into one entry; in React Query, `useInfiniteQuery` owns multiple
pages under ONE key, so page must leave the key (otherwise every page would be a separate cache
entry and there would be nothing to append to). Keeping the filter args in the key gives automatic
**per-filter isolation** (FR-016): each filter combination is its own cached infinite list, so
changing a filter switches to a different key and never mixes criteria — replacing the legacy
manual `page=1` reset + `addConsultantConversations` replace path.

**Key hygiene**: normalize `filterArgs` so `undefined` and "all" collapse to the same canonical key
(omit empty filters) — otherwise `{}` vs `{ schoolCategoryId: undefined }` would key differently and
duplicate cache entries. The hook builds `filterArgs` by including only defined values.

### Decision B — pagination via `useInfiniteQuery`
**Choice**:
```
useInfiniteQuery({
  queryKey: ['consultant-conversations', userId, filterArgs],
  queryFn: ({ pageParam }) => fetchConsultantConversations({ userId, page: pageParam, ...filterArgs }),
  initialPageParam: 1,
  getNextPageParam: (last) =>
    last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
  enabled: !!userId,
})
```
- First page == legacy `page === 1` replace; subsequent pages == legacy append. React Query's page
  array replaces the RTK `merge`/`addConsultantConversations` accumulation.
- `getNextPageParam → undefined` at the last page == legacy `loadMore` guard `page < totalPages`
  (FR-002 "stop cleanly").
- Pull-to-refresh = `refetch()` (refetches all loaded pages) or reset to page 1 (FR-008); on filter
  change the key changes, so no manual `setPage(1)` is needed.

### Decision C — flatten + dedupe in `select`
The list renders `data.pages.flatMap(p => p.data)`. Because backend pagination can re-emit a row
that moved between pages, we dedupe by `id` while flattening (port of the legacy `existingIds` Set
in `addConsultantConversations`) so SC-005 (0 duplicates) holds. Done in a memoized `select` so the
flattened/deduped array is stable for `FlatList`.

### Decision D — live updates via `setQueryData`, not a store
**Choice**: a pure transform `upsertConsultantConversationInCache(qc, key, payload)` that mutates the
`InfiniteData<Page>` for the active key:
1. Search every `page.data` for `id === conversationId`.
2. If found: merge non-null payload fields into the item (shallow-merge `visitor` and
   `schoolCareRequest` to preserve known detail — FR-013), remove it from its page, prepend it to
   `pages[0].data`.
3. If absent: build a new item (`node:'consultants'`, `nodeId/adviserId:userId`, `updatedAt: sentAt
   || Date.now()`) and prepend to `pages[0].data`.
4. Re-sort `pages[0].data` by `updatedAt` desc (newest first).
This is the line-for-line port of `updateConsultantConversationFromSocket`, but immutable and over
React Query's page model instead of a Redux array. It honors Principle I (no parallel store).

**Why setQueryData over invalidate**: invalidation would refetch and lose optimistic move-to-top
latency (SC-004 < 1s) and could fight pull-to-refresh; a targeted transform is instant and
duplicate-safe. We invalidate only on reconnect to backfill missed events.

**Active-key targeting**: the socket callback applies the transform to the currently-mounted key
(the active filter). For events that do not match the active filter, the transform may insert an
item the user then filters away; we keep parity with legacy (which also unshifted regardless) and
accept that the next refetch reconciles. Edge: skip move-to-top if the affected conversation is the
one currently open and a read just occurred, to avoid clobbering `markRead` (spec edge case).

### Decision E — filters in Zustand, ids → numeric ranges in the hook
Filter selections (`categoryId`, `studyProgramId`, `tuitionValue`, `childrenAge`) live in the
existing `store/school-filters.store.ts` (persisted → FR-015/SC-007). The hook converts UI ids to
backend params using `constants/school-reference.ts`:
- `tuitionValue` (e.g. `tuition_2`) → `{ minTuition: 1_000_000, maxTuition: 3_000_000 }`
  (`getTuitionRange`).
- `childrenAge` (e.g. `children_age_2`) → `{ childrenFrom: 1, childrenTo: 3 }` (`getChildrenAgeRange`).
- `categoryId`/`studyProgramId` pass through as `schoolCategoryId`/`studyProgram`.
This is the legacy `getTuitionRange`/`getChildrenAgeRange` logic, relocated from the screen into the
hook so the screen holds no derivation state.

### Decision F — socket join + lifecycle
Joining the consultant node (`joinNode('consultants', userId)`) and re-joining on app-active /
reconnect ports the legacy `socketJoinNode` thunk + `AppState` effect; in V2 these are
`socketService` singleton calls invoked from `useConsultantInboxSocket` (and/or the shared
`useSocketLifecycle`). The callback registration replaces `setConsultantConversationCallback` —
which in legacy only logged; in V2 it performs the actual cache transform.

## 3. Open questions / risks
- **Filtered live insert**: backend events do not carry the active filter context, so an inserted
  item may not match the current filter. Mitigation: keep legacy parity (insert + sort) and rely on
  refetch on next focus/refresh; optionally client-side filter the inserted item against the active
  `filterArgs` before unshift. Decision deferred to implementation; spec FR-011/edge case covers it.
- **`updatedAt` normalization**: legacy stores ms numbers and sorts numerically; ensure the fetcher
  normalizes server timestamps (string/Date) to ms at the zod boundary so cache sort and live-event
  sort agree (SC-004 ordering).
- **perPage**: legacy used `perPage: 15` in the screen (service default 10). V2 uses
  `config.conversationsPageSize` (20) unless product specifies 15; documented in data-model.
</content>
