# Research: Parent Conversations and Chat — Cache Design

This document is the hard-part design: how the legacy `conversationsSlice` normalized cache
(`byId` / `bySchool`) is expressed as TanStack React Query `useInfiniteQuery` caches, and exactly
how each socket event maps to a `queryClient.setQueryData` updater. It grounds `plan.md` and is the
authority `data-model.md` references for the per-reducer operations.

## 1. Query-key design

Centralized in a small `chatKeys` helper (colocated with the hooks). Keys must isolate data per
school and per conversation (FR-016) so a school switch or a thread switch can never mix data.

```ts
const chatKeys = {
  schoolConversations: (schoolId: string) =>
    ['conversations', 'school', schoolId] as const,        // useInfiniteQuery (list)
  messages: (conversationId: string) =>
    ['messages', conversationId] as const,                 // useInfiniteQuery (thread)
};
```

- `schoolId` / `conversationId` are stringified at the boundary (route params are strings; legacy
  used numbers). All comparisons inside updaters use the string form to avoid `==`/`===` mismatches
  that bit the legacy code (`conv.id == conversationId`).
- Selecting a different school in `chat-ui.store` simply changes the `schoolId` argument, which
  selects a different cache entry — no manual `clearSchoolConversations` needed.

## 2. Conversation list — `useInfiniteQuery` shape

```ts
useInfiniteQuery({
  queryKey: chatKeys.schoolConversations(schoolId),
  enabled: !!schoolId,
  initialPageParam: 1,
  queryFn: ({ pageParam }) => fetchSchoolConversations(schoolId, pageParam, PER_PAGE), // zod-parsed
  getNextPageParam: (last) =>
    last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
});
```

- **Cache shape**: `{ pages: Page[]; pageParams: number[] }`, where
  `Page = { data: ConversationItem[]; pagination: Pagination }`. This preserves the legacy
  `bySchool[schoolId].data` + `pagination` per page rather than a single flattened array.
- **Ordering**: the legacy slice re-sorted the merged array by `updatedAt` desc on every mutation.
  In V2 the canonical sorted view is produced in a `select` that flattens
  `pages.flatMap(p => p.data)`, then de-dupes by `id` (last write wins), then sorts by `updatedAt`
  desc. Sorting in `select` (not in the cache) keeps the page structure intact for `fetchNextPage`
  while always presenting newest-first to the FlatList (FR-001).
- **Pagination / load-more**: `fetchNextPage()` on FlatList `onEndReached`; `hasNextPage` gates it;
  `isFetchingNextPage` drives the footer spinner. Replaces the manual `page`/`isLoadingMore`/
  `hasLoadMoreBeenCalledRef` machinery in legacy `useConversations.ts`.
- **Refresh**: pull-to-refresh calls `refetch()`, which refetches page 1 (and React Query trims the
  page list), replacing the legacy `clearSchoolConversations` + `setPage(1)` + `refetch` dance.

## 3. Message thread — `useInfiniteQuery` shape

The legacy slice kept `byId[conversationId].messages` as a flat array, prepending older pages and
de-duping by `_id` (`addPaginatedMessages`). In V2:

```ts
useInfiniteQuery({
  queryKey: chatKeys.messages(conversationId),
  initialPageParam: 1,
  queryFn: ({ pageParam }) => fetchMessages(conversationId, pageParam, PER_PAGE), // zod-parsed
  getNextPageParam: (last) =>
    last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
});
```

- **"Next page" means OLDER messages.** Page 1 is the newest messages; subsequent pages are older.
  GiftedChat is `inverted`, so its `onLoadEarlier`/`loadEarlier` is wired to `fetchNextPage` /
  `hasNextPage`, and `isFetchingNextPage` → `isLoadingEarlier`. This is the literal V2 form of the
  legacy `isOlderMessages` prepend.
- **Flatten for GiftedChat**: `select` flattens all pages, de-dupes by `_id`, and maps each
  `ChatMessage` → GiftedChat `IMessage` (newest first, matching `inverted`). De-dupe by `_id` is the
  single source of truth for "no duplicates" (SC-003), replacing the legacy `processedMessageIds`
  ref in `useSocketMessages.ts`.
- **Live + optimistic messages** are written into **page 0 / the first (newest) page** via
  `setQueryData` (see §4), so they always sort to the bottom of the inverted list.

## 4. Socket event → `setQueryData` updater mapping

`useSocketChat(conversationId, schoolId)` subscribes to `socketService` events on mount and
unsubscribes on unmount, and joins/leaves the conversation room. All mutations are immutable
`setQueryData` updaters operating on the `InfiniteData` shape.

### 4a. `newMessage` (inbound, thread) → append + dedupe

Replaces `useSocketMessages.handleNewMessage` + `addMessage`.

```text
IF event.conversationId === current conversationId:
  setQueryData(messages(conversationId), (old) => {
    if (!old) return old;
    if (anyPage.some(m => m._id === event.message._id)) return old;   // DEDUPE by _id (SC-003)
    const [newest, ...rest] = old.pages;
    return { ...old, pages: [{ ...newest, data: [...newest.data, mapped] }, ...rest] };
  });
```

- De-dupe is by `_id` only (the legacy composite `_id-content-sentAt` key was a workaround for
  re-renders; a stable `_id` in the cache makes it unnecessary).
- The same `newMessage` ALSO drives the list update in §4c (preview/sort/unread), because a new
  message changes the conversation's last-message and order.

### 4b. Optimistic send (`useSendMessage`) → append + reconcile

Replaces `useSendMessage.ts` (`dispatch(addMessage)` + `socketSendMessage`).

```text
onMutate(text):
  build optimistic ChatMessage { _id: tempId, status: 'sending', sentAt: Date.now(), sender: me }
  setQueryData(messages(conversationId)) → append to newest page (same as 4a)
  ALSO setQueryData(schoolConversations(schoolId)) → set lastestMessage/updatedAt, move-to-top (4c)
  socketService.sendMessage(payload)
onSuccess(confirmed):
  setQueryData(messages) → replace the tempId entry with the confirmed message (preserve order)
onError:
  setQueryData(messages) → mark the tempId entry failed (or remove) so no phantom remains (FR-008)
```

- The temp id (`temp:<uuid>`) is never reused; when the server echoes the real `_id` via
  `newMessage`, the dedupe in §4a sees the temp entry is already reconciled to the real `_id`, so no
  duplicate appears.

### 4c. `updateConversation` / `newMessage` (list) → upsert + re-sort + unread-flip

Replaces `updateConversationFromSocket`.

```text
setQueryData(schoolConversations(payload.nodeId), (old) => {
  if (!old) return old;                                  // school not loaded → ignore (legacy did same)
  const flat = dedupeById(old.pages.flatMap(p => p.data));
  const idx = flat.findIndex(c => c.id === payload.conversationId);
  let next;
  if (idx >= 0) {
    next = mergeNonNull(flat[idx], {                     // only overwrite provided fields (legacy parity)
      lastestMessage: payload.content,
      updatedAt: payload.sentAt,
      status: payload.status,
      visitorId: payload.senderId,
      phone: payload.phone,
    });
  } else {
    next = buildNewConversationItem(payload);            // upsert: unshift a new item
  }
  // UNREAD FLIP: if this conversation is NOT the currently open one, mark unread.
  next.unread = payload.conversationId !== openConversationId;
  // Re-place into a single sorted page, newest (updatedAt desc) first.
  const merged = sortByUpdatedAtDesc(upsert(flat, next));
  return repackIntoFirstPage(old, merged);               // keep pageParams; collapse data into page 0
});
```

- **Move-to-top** is a consequence of `sortByUpdatedAtDesc`, exactly as the legacy reducer did
  (`.sort((a,b) => b.updatedAt - a.updatedAt)`), satisfying FR-013 / SC-004.
- **`mergeNonNull`** mirrors the legacy "only add fields that are not null/undefined" merge so a
  socket event that omits a field never clobbers good data.
- **Unread model**: V2 introduces an explicit `unread` boolean on the cached list item (derived,
  not from the server) so the list can show the indicator without a separate store. Opening a
  conversation flips it back (§4e).
- **Page repacking**: to keep `getNextPageParam` valid after collapsing into page 0, we keep
  `pages[0]` as the working page and preserve `pages[1..]`/`pageParams`. The `select` re-flattens +
  re-sorts anyway, so the FlatList view stays correct.

### 4d. `typing` → UI store, NOT the query cache

```text
socket 'typing' { conversationId, isTyping } → useChatUIStore.getState().setTyping(id, isTyping)
```

Typing is ephemeral UI state (Constitution I), so it lives in `chat-ui.store.typingByConversation`,
never in React Query. GiftedChat's `renderFooter` reads it. Stale-typing is cleared on a short
timeout and on any `newMessage` for that conversation.

### 4e. `seen` / mark-seen → cache + emit

- **Inbound `seen` (peer saw my message)**: update the affected messages' status in the thread
  cache via `setQueryData(messages(...))` so GiftedChat shows the seen tick (FR-011).
- **Outbound mark-seen (I opened the conversation)**: on thread mount, `useSocketChat` emits
  `seen`/`markSeen` to the server AND flips the list item's `unread` to `false` via
  `setQueryData(schoolConversations(...))` (FR-012, SC-007). It also fires the REST mark-seen call
  in `api/conversations.ts` for durability.

## 5. Join / leave room lifecycle

`useSocketChat` joins the conversation room on mount (so the server routes `newMessage`/`typing`/
`seen` there) and leaves on unmount. The list screen joins the school node room (for
`updateConversation`). Joined rooms are tracked in `store/socket.store.joinedNodes`. The transport
singleton (`services/socketService`) exposes `joinConversation`, `leaveConversation`, `sendMessage`,
`emitTyping`, `emitSeen`, and `on*`/`off*` subscription methods — all React-free per Constitution III.

## 6. Why no parallel store (decision record)

The legacy `conversationsSlice` was a ~700-line normalized cache that conflated server lists, message
threads, pagination, AND UI selection — the constitution's named "single biggest source of bugs."
Putting the lists back into any Zustand store would re-introduce two sources of truth that drift on
every socket event. React Query already provides per-key isolation, background refetch, persistence,
and an immutable update primitive (`setQueryData`); the socket handlers are the only writers besides
`queryFn`, and they are concentrated in `useSocketChat` for auditability. This is the explicit intent
recorded in `lib/query-client.ts` and the constitution.
