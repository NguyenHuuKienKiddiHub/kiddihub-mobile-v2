# Data Model: Parent Conversations and Chat

Defines the V2 entities for this feature and maps EACH relevant legacy `conversationsSlice` reducer
to its concrete React Query cache operation. The cache shapes and updater bodies are specified in
`research.md`; this file is the per-reducer translation table plus the entity schemas.

## Entities

### ConversationItem (list item)

Represents one parent↔school thread as shown in the list. Ported from legacy
`types/conversation.ts` `ConversationItem`, normalized for V2 (string ids, derived `unread`).

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Conversation id (legacy `number` → stringified at boundary). De-dupe / sort key. |
| `node` | `string` | Owning node type; `'schools'` for the parent surface. |
| `nodeId` | `string` | School id; the `setQueryData` target for `updateConversation`. |
| `visitorId` | `string` | The parent/visitor participant id. |
| `visitor` | `{ name?: string; avatar?: string }` (optional) | Counterpart display identity. |
| `lastestMessage` | `string` | Last-message preview (legacy spelling kept); may contain inline HTML → rendered with `react-native-render-html` (FR-018). |
| `adviserId` | `string` | Assigned adviser, if any. |
| `status` | `number` | Server-side conversation status (legacy `0` default). |
| `updatedAt` | `number` | Epoch ms; normalized from `Date`/`string`/`number`. **Sort key (desc).** |
| `phone` | `string \| null` | Optional contact phone from socket payload. |
| `unread` | `boolean` (V2-derived) | Not from server. Set by socket updaters when the item is updated and is not the open conversation; cleared on open. Drives the unread indicator (FR-003/FR-012). |
| `schoolCareRequest` | object (optional) | Carried through for consultant parity; unused on the parent list. |

Validated by a zod schema in `types/chat.ts`; `updatedAt` coerced to epoch ms in the parse step.

### ChatMessage (thread message)

One message in a thread. Ported from legacy `ChatMessage`, mapped to GiftedChat `IMessage` in the
hook `select`.

| Field | Type | Notes |
|---|---|---|
| `_id` | `string` | Unique id. **Sole de-dupe key (SC-003)** and GiftedChat key. Optimistic sends use `temp:<uuid>` until the server echo reconciles it. |
| `conversationId` | `string` | Owning conversation. |
| `content` | `string` | Body; may contain inline HTML (FR-018). |
| `attachment` | `{ url: string; name: string } \| null` | Optional. |
| `senderId` | `string \| null` | E.g. `schools:<id>` / `visitors:<id>`; determines bubble side + avatar/name. |
| `sentAt` | `number` | Epoch ms; normalized from `Date`/`string`/`number`. Ordering within a thread. |
| `report` | `{ reason: string; note: string } \| null` | Optional. |
| `nodeId` | `string \| null` | Sending node id. |
| `node` | `'schools' \| 'consultants' \| 'visitors'` | Sender node type. |
| `status` | `'sending' \| 'sent' \| 'seen' \| number` | Delivery/seen state. `'sending'` = optimistic; flips to seen on inbound `seen` (FR-011). |

Validated by a zod schema in `types/chat.ts`. The legacy `ConversationData` wrapper (`{ id, recipient,
school, messages, pagination }`) is NOT recreated: messages live in the `useMessages` infinite cache,
and `recipient`/`school` identity is read from the conversation detail / list item, removing the
legacy `byId` normalized blob entirely.

### SelectedSchool (UI, not server data)

`chat-ui.store.currentSchool` (`{ id, name, slugName?, avatar? }`). Drives which
`schoolConversations(schoolId)` query is active. Ephemeral session state (Constitution I).

## Legacy reducer → React Query cache operation

Cache keys: `S = chatKeys.schoolConversations(schoolId)`, `M = chatKeys.messages(conversationId)`.
Infinite-cache shape: `{ pages, pageParams }` (see research.md §2–§3).

| Legacy reducer (`conversationsSlice`) | Purpose in legacy | V2 owner | React Query cache operation |
|---|---|---|---|
| `addSchoolConversations` | Replace page 1 / merge+dedupe later pages into `bySchool[id].data`, store pagination, sort `updatedAt` desc | `hooks/useSchoolConversations` | Not a manual write. `queryFn` returns each `{ data, pagination }` page; page 1 = the query, pages 2+ = `fetchNextPage`. Dedupe-by-`id` + sort `updatedAt` desc happen in the `select` over `pages.flatMap(p => p.data)`. |
| `addPaginatedMessages` | Create thread if missing; page 1 / non-older = replace; older pages = prepend new unique (dedupe by `_id`); save pagination | `hooks/useMessages` | `queryFn` returns each older page; `fetchNextPage` (= "load earlier", since `inverted`) appends an older page. Dedupe-by-`_id` + oldest→newest flatten happen in the `select`. No manual prepend. |
| `addMessage` | Push a message into `byId[id].messages` (used by optimistic send AND inbound socket) | `hooks/useSendMessage` (optimistic) + `hooks/useSocketChat` (inbound) | `setQueryData(M, …)`: dedupe by `_id`, then append to the **newest** page's `data`. Inbound path = research.md §4a; optimistic path = §4b. |
| `updateConversationFromSocket` | Upsert list item from a socket event: `mergeNonNull` preview/`updatedAt`/`status`/`visitorId`/`phone`, or `unshift` a new item; re-sort `updatedAt` desc | `hooks/useSocketChat` | `setQueryData(S where schoolId = payload.nodeId, …)`: if school not cached → return unchanged (legacy parity); else flatten+dedupe, find by `id`, `mergeNonNull` updates or build+upsert a new item, set `unread = (id !== openConversationId)`, sort `updatedAt` desc, repack into page 0 (research.md §4c). |
| `setCurrentSchool` | Set `currentSchool` (with cleaned avatar) | `store/chat-ui.store` | `useChatUIStore.setCurrentSchool(...)`. No query write; changing `schoolId` selects a different `S` key. |
| `clearSchoolConversations` | Wipe `bySchool[id]` (used by pull-to-refresh) | `hooks/useSchoolConversations` | `queryClient.invalidateQueries({ queryKey: S })` (or `refetch()` page 1). No manual wipe. |
| `clearMessages` | Delete `byId[id]` + remove from every `bySchool` | `lib/query-client` | `queryClient.removeQueries({ queryKey: M })`; global logout purge via `clearQueryCache()`. |
| `fetchConversationStart/Success/Failure` | Loading/error + store a single conversation's messages in `byId` | `hooks/useMessages` | React Query's `isLoading` / `isError` / `data`. No reducer equivalent; the `byId` blob is gone. |
| `updateConversationProfile` | Attach `recipient`/`school` to `byId[id]` | conversation detail query / list item | Counterpart identity comes from the list item (`visitor`) or a detail query, not a separate normalized write. |
| `updateVisitorName` | Rename visitor in `byId` + `bySchool` | `hooks/useSocketChat` | `setQueryData(S, …)` patch the matching item's `visitor.name` (and thread header reads from it). |
| Typing (legacy ad-hoc) | n/a in slice | `store/chat-ui.store` | `setTyping(conversationId, isTyping)` — UI store, never the query cache (research.md §4d). |
| Mark-seen / unread | n/a in slice | `hooks/useSocketChat` + `api/conversations.ts` | On open: emit `seen`, REST mark-seen, and `setQueryData(S)` to flip `unread = false`; inbound `seen` → `setQueryData(M)` to mark message status `seen`. |
| Consultant reducers (`fetchConsultantConversations*`, `addConsultantConversations`, `updateConsultantConversationFromSocket`, `clearConsultantConversations`, `setCurrentConsultant`) | Consultant inbox list | spec 007 (consultant) | Out of scope here. The same `useInfiniteQuery` + `setQueryData` patterns apply, keyed by `['conversations','consultant',userId]`; the chat detail (`useMessages`/`useSendMessage`/`useSocketChat`) is shared. |

## Invariants

- **One source of truth per kind**: list items only in `S`, thread messages only in `M`, UI
  selection/typing/draft only in `chat-ui.store`. No data is duplicated across these (Constitution I).
- **De-dupe keys are stable**: list by `id`, thread by `_id`. Optimistic temp ids (`temp:*`) are
  reconciled to the server `_id` before the inbound echo, so an item is never shown twice (SC-003).
- **Ordering**: list and any list-rewrite sort by `updatedAt` desc; thread renders newest-at-bottom
  via GiftedChat `inverted`. Ordering is derived in `select`, never persisted in the cache shape.
- **Isolation**: a school switch or thread switch changes the query key, so caches never bleed
  across schools/conversations (FR-016, SC-006).
