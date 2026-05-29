# Data Model: Consultant Inbox

Phase 1 output. Maps the legacy `conversationsSlice` consultant reducers
(`addConsultantConversations`, `updateConsultantConversationFromSocket`) to React Query cache
operations, and defines the typed entities for the consultant `ConversationItem`, its embedded
`schoolCareRequest`, and the filter args.

## Entities

### ConsultantConversation (inbox item)
Ports the legacy `ConversationItem` as used in `byConsultant`. Validated by zod at the fetch
boundary; `any` is eliminated.

| Field | Type | Notes (legacy origin) |
|---|---|---|
| `id` | `number` | Conversation id; dedupe + cache lookup key. |
| `node` | `'consultants'` | Owning node type; always `'consultants'` for this list. |
| `nodeId` | `number` | The assigned consultant id (`userId`). |
| `adviserId` | `string` | Consultant id as string (legacy `userId.toString()`). |
| `visitorId` | `string` | From socket `senderId`. |
| `lastestMessage` | `string` | Latest-message preview (legacy spelling kept; from `content`). |
| `status` | `number` | `0` = unread, `1` = read (drives the unread dot; `markRead` sets `1`). |
| `updatedAt` | `number` (ms) | Last activity; sort key (desc). Normalized to ms at the boundary. |
| `phone` | `string \| null` | Fallback identity when no visitor name. |
| `visitor` | `Visitor?` | Embedded; shallow-merged on live update. |
| `schoolCareRequest` | `SchoolCareRequest?` | Embedded; shallow-merged on live update. |

### Visitor
| Field | Type | Notes |
|---|---|---|
| `name` | `string?` | Display name; primary identity. |
| `avatar` | `string?` | Avatar URL; generic fallback when absent. |

### SchoolCareRequest (detail)
Drives the item's chips. Location precedence: `place` → `district` → `province` (most specific
non-empty wins). Ranges map to the reference tables.

| Field | Type | Notes |
|---|---|---|
| `schoolCategoryId` | `number?` | → category name via `schoolCategories`. |
| `studyProgram` | `number?` | → program name via `studyPrograms`. |
| `phone` | `string?` | Care-request contact (fallback after `visitor.name`/`phone`). |
| `minTuition` | `number?` | → matched against `tuitions[].value` to label a tuition chip. |
| `maxTuition` | `number?` | (same) |
| `childrenFrom` | `number?` | → matched against `childreAges[].value` to label an age chip. |
| `childrenTo` | `number?` | (same) |
| `placeId` / `place.name` | `number? / string?` | Highest-precedence location. |
| `districtId` / `district.name` | `number? / string?` | Mid-precedence location. |
| `provinceId` / `province.name` | `number? / string?` | Lowest-precedence location. |

### ConsultantFilterArgs (query-key payload)
The backend filter params, derived from `school-filters.store` selections. Only defined values are
included (canonical key — see research.md Decision A).

| Field | Type | Source selection |
|---|---|---|
| `schoolCategoryId` | `number?` | `filters.categoryId` |
| `studyProgram` | `number?` | `filters.studyProgramId` |
| `minTuition` / `maxTuition` | `number?` | `filters.tuitionValue` → `tuitions[].value.{min,max}` |
| `childrenFrom` / `childrenTo` | `number?` | `filters.childrenAge` → `childreAges[].value.{min,max}` |
| `perPage` | `number` | `config.conversationsPageSize` (legacy screen used 15) |

`page` is the `useInfiniteQuery` pageParam, NOT part of the args/key.

### Page (fetch response)
```
{ data: ConsultantConversation[], pagination: { total, page, perPage, totalPages } }
```
React Query stores these as `InfiniteData<Page>` ( `{ pages: Page[], pageParams: number[] }` ).

## Reference data (constants/school-reference.ts)
Ported from `config/school.ts` + `store/schoolCategory.json`:
- `tuitions`: 5 ranges (`tuition_1`..`tuition_5`), each `{ id, text, value:{min,max} }` in VND
  (Dưới 1 triệu … Trên 7 triệu).
- `studyPrograms`: ids `52` Chuẩn Bộ Giáo Dục, `54` Montessori, `53` STEAM, `59` GSP.
- `childreAges`: 3 ranges (`children_age_1`..`3`), each `{ id, text, value:{min,max} }` in years.
- `schoolCategories`: from the JSON (`{ id, name }`), default label "Mầm non".

## Cache key
`['consultant-conversations', userId, ConsultantFilterArgs]` — one infinite list per consultant per
filter combination (per-filter isolation, FR-016). Replaces RTK `serializeQueryArgs`.

## Reducer → cache-operation mapping

### `addConsultantConversations` → `useInfiniteQuery` paging + dedupe-flatten
| Legacy step | V2 equivalent |
|---|---|
| `if (page===1) data = conversations` | First page fetched under the (new) key; `useInfiniteQuery` `pages=[page1]`. |
| else dedupe by `id`, push new | `fetchNextPage()` appends `pages[n]`; flatten dedupes by `id` in `select`. |
| set `pagination` | Each page carries its `pagination`; `getNextPageParam` reads `page < totalPages`. |
| (filter change) callers `setPage(1)` | Filter change mutates the key → fresh page-1 query; no manual reset. |

No Zustand writes — server data lives only in the query cache (Principle I).

### `updateConsultantConversationFromSocket` → `upsertConsultantConversationInCache(qc, key, payload)`
Pure, immutable transform over `InfiniteData<Page>`; written with `queryClient.setQueryData(key, fn)`.

```
setQueryData(key, (old) => {
  if (!old) return old;
  const pages = old.pages.map(p => ({ ...p, data: [...p.data] }));
  const flatIndex = locate(pages, payload.conversationId); // {pageIdx, itemIdx} | null

  let item;
  if (flatIndex) {
    const existing = pages[flatIndex.pageIdx].data[flatIndex.itemIdx];
    item = {
      ...existing,
      ...(payload.content   != null && { lastestMessage: payload.content }),
      ...(payload.status    != null && { status: payload.status }),
      ...(payload.sentAt    != null && { updatedAt: payload.sentAt }),
      ...(payload.senderId  != null && { visitorId: payload.senderId }),
      ...(payload.phone     != null && { phone: payload.phone }),
      ...(payload.visitor   && { visitor: { ...existing.visitor, ...payload.visitor } }),
      ...(payload.schoolCareRequest &&
          { schoolCareRequest: { ...existing.schoolCareRequest, ...payload.schoolCareRequest } }),
    };
    pages[flatIndex.pageIdx].data.splice(flatIndex.itemIdx, 1); // remove from current position
  } else {
    item = {
      id: payload.conversationId, node: 'consultants', nodeId: userId,
      adviserId: String(userId), visitorId: payload.senderId ?? '',
      lastestMessage: payload.content ?? '', status: payload.status ?? 0,
      updatedAt: payload.sentAt ?? Date.now(), phone: payload.phone ?? null,
      ...(payload.visitor && { visitor: payload.visitor }),
      ...(payload.schoolCareRequest && { schoolCareRequest: payload.schoolCareRequest }),
    };
  }

  pages[0].data.unshift(item);                                   // move/insert to top
  pages[0].data.sort((a,b) => (b.updatedAt - a.updatedAt));      // newest first
  return { ...old, pages };
});
```

| Legacy step (`updateConsultantConversationFromSocket`) | V2 cache op |
|---|---|
| `findIndex(conv.id == conversationId)` | `locate(pages, conversationId)` across all pages. |
| build `updates` from non-null fields only | spread-guards above (same fields). |
| shallow-merge `visitor` / `schoolCareRequest` | `{ ...existing.x, ...payload.x }` (FR-013). |
| `splice(index,1)` then `unshift(updated)` | remove from its page, `pages[0].data.unshift(item)` (FR-011). |
| else build new item + `unshift` | `else` branch builds + unshifts new item (FR-011). |
| `data.sort((a,b)=>b.updatedAt-a.updatedAt)` | `pages[0].data.sort(...)` (FR-012). |

### `seenMessage` + optimistic read (open press) → `markReadInCache(qc, key, conversationId)`
Legacy `handleConversationPress`: `socketService.seenMessage(id)` + optimistic
`dispatch(update…FromSocket{ status:1 })`. V2:
```
setQueryData(key, (old) => mapItem(old, conversationId, (it) => ({ ...it, status: 1 })));
```
`mapItem` updates in place (no move/sort) so opening only clears the unread dot (FR-010, SC-006);
it must not be overwritten by a concurrent inbound update for the same id (spec edge case).

## Invariants
- **Sort**: every transform leaves `pages[0].data` (and effectively the flattened list) ordered by
  `updatedAt` desc (FR-012, SC-001).
- **Uniqueness**: a conversation id appears at most once across all pages — enforced by `locate`+
  remove before unshift in upsert, and by dedupe-flatten for pagination (FR-007, SC-005).
- **Timestamp**: `updatedAt` is always ms (normalized at the fetch boundary and from socket
  `sentAt`) so cache sort and live-event sort compare consistently.
- **Isolation**: distinct filter combinations are distinct keys; no transform crosses keys (FR-016).
</content>
