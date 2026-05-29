# Implementation Plan: Parent Conversations and Chat

**Branch**: `006-parent-conversations-and-chat` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-parent-conversations-and-chat/spec.md`

## Summary

Re-implement the parent school conversation list and the real-time chat detail on the V2 stack.
The legacy app stored both the conversation list and the message threads in a single hand-rolled
normalized Redux slice (`conversationsSlice` with `byId` / `bySchool`), and reconciled live socket
events by dispatching reducers. In V2, all server lists live in TanStack React Query: the list is a
`useInfiniteQuery` keyed by school, the thread is a `useInfiniteQuery` keyed by conversation, and
every socket event becomes a `queryClient.setQueryData` updater (append / dedupe / re-sort /
unread-flip). Ephemeral UI state (selected school, per-conversation typing, per-conversation draft)
moves to the existing `chat-ui.store`. GiftedChat (UI) and `react-native-render-html` (rich
last-message/message rendering) are retained. The screens are the already-scaffolded Expo Router
routes `app/(app)/(parent)/messages.tsx` and `app/(app)/chat/[conversationId].tsx`.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x, Expo SDK 54 (New
Architecture ON).

**Primary Dependencies**: `expo-router` (typed file routes), `@tanstack/react-query` (server state +
`useInfiniteQuery` + `queryClient.setQueryData` cache surgery), `zustand` + `immer` (UI state via
`store/chat-ui.store.ts`), `axios` (`api/client.ts` main REST client), `react-native-gifted-chat`
(thread UI), `react-native-render-html` (rich message / last-message rendering), `socket.io-client`
via the `services/socketService` singleton + `store/socket.store.ts`. Forms are trivial here
(single composer), so `react-hook-form` + `zod` are used only for route-param validation.

**Storage**: Server cache is React Query, persisted to AsyncStorage via the existing
`queryPersister` in `lib/query-client.ts`. No new persisted store; selected school lives in the
in-memory `chat-ui.store` for the session.

**Testing**: Component/hook tests with the project test runner; manual acceptance against the
acceptance scenarios in spec.md (live socket send/receive, pagination, school switch).

**Target Platform**: iOS + Android only (no web), dev-client builds (never Expo Go).

**Project Type**: Mobile app (Expo Router) with a remote REST API + socket.io real-time channel.

**Performance Goals**: List visible < 2 s (SC-001); optimistic send < 200 ms, inbound render
< 1 s (SC-002); list re-sort/unread < 1 s (SC-004); 60 fps scroll on the thread and list.

**Constraints**: Zero visible duplicate messages (SC-003); per-school and per-conversation cache
isolation (FR-016); graceful empty / loading / no-school states; safe inline-HTML rendering.

**Scale/Scope**: Two routes, four new hooks, one new types module, one new api module, one new query
keys helper. Parent-facing only; the consultant list reuses the same chat detail and cache patterns
in spec 007.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. Conversations and
  messages live ONLY in React Query (`useSchoolConversations`, `useMessages`). Live socket events
  mutate the query cache via `queryClient.setQueryData`, not a parallel store. Only ephemeral UI
  state (`currentSchool`, `typingByConversation`, `draftByConversation`) lives in `chat-ui.store`.
  This is the deliberate dismantling of the legacy `conversationsSlice` normalized cache called out
  in the constitution's rationale.
- **II. File-Based Routing via Expo Router** — PASS. Uses the existing routes
  `app/(app)/(parent)/messages.tsx` (list) and `app/(app)/chat/[conversationId].tsx` (detail). No
  navigator trees. Imperative navigation to a thread uses the global `router`. The
  `conversationId` and optional `nodeType` route params are validated with zod.
- **III. Framework-Agnostic Singletons for Side-Effectful Subsystems** — PASS. `socketService`
  stays React-free and store-library-agnostic in its signatures. The chat feature subscribes to its
  events from a React hook (`useSocketChat`) and performs the cache surgery there; `socketService`
  does not import React Query. Emits (join/leave/typing/seen/sendMessage) are thin methods on the
  singleton.
- **IV. Validated Config & Typed Boundaries** — PASS. No `process.env` reads; socket/API URLs come
  from `lib/env.ts`. API list/message responses are parsed with zod at the boundary
  (`api/conversations.ts`) before entering the cache. `strict` TypeScript; any `any` (e.g. legacy
  `senderId` shapes) carries an inline justification.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS (N/A for new native modules).
  This feature adds no native modules; GiftedChat and render-html are JS. Socket transport is shared
  with calls and configured elsewhere.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/006-parent-conversations-and-chat/
├── plan.md          # This file
├── spec.md          # WHAT/WHY (technology-agnostic)
├── research.md      # Cache-key design + socket→setQueryData updater mapping
└── data-model.md    # Legacy reducer → React Query op mapping; entity definitions
```

### Source Code (repository root)

```text
app/(app)/
├── (parent)/
│   └── messages.tsx              # Parent conversation list screen (US1/US3 surface)
└── chat/
    └── [conversationId].tsx      # GiftedChat thread detail (US1/US2 surface; shared w/ consultant)

hooks/
├── useSchoolConversations.ts     # useInfiniteQuery: list by school, pageParam=page
├── useMessages.ts                # useInfiniteQuery: thread by conversation, older-first prepend
├── useSendMessage.ts             # useMutation: optimistic append + socket emit + reconcile
└── useSocketChat.ts              # join/leave + typing/seen + newMessage/updateConversation cache surgery

store/
└── chat-ui.store.ts              # EXISTING — currentSchool, typingByConversation, draftByConversation

services/
└── socketService.ts              # EXISTING singleton — add chat emits + on(...) subscriptions

api/
├── conversations.ts              # NEW — REST calls + zod parsing for list/messages/markSeen
└── endpoints.ts                  # EXISTING — conversations.bySchool / detail / messages

lib/
└── query-client.ts               # EXISTING — queryClient + persister + clearQueryCache

types/
└── chat.ts                       # NEW — ConversationItem, ChatMessage zod schemas + types

components/screens/chat/          # Ported presentational pieces (ChatBody/MessageBubble/InputToolbar)
components/screens/conversation/  # Ported list pieces (ConversationItem, SchoolSelector)
```

**Structure Decision**: Mobile app on Expo Router. The two screens already exist as placeholders;
this plan fills them and adds the four hooks, the typed `api/conversations.ts` boundary, the
`types/chat.ts` schemas, and a small `chatKeys` query-key helper (colocated in
`hooks/useSchoolConversations.ts` / `useMessages.ts` or a shared `hooks/chatKeys.ts`). No new top-level
directories are introduced.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `store/slices/conversationsSlice.ts` `bySchool[schoolId]` normalized list + pagination | `useSchoolConversations(schoolId)` `useInfiniteQuery`, key `['conversations','school',schoolId]` | Per-school isolation is now per query key (FR-016); sort-by-`updatedAt`-desc moves into the `select`/updater. |
| `conversationsSlice` `byId[conversationId].messages` | `useMessages(conversationId)` `useInfiniteQuery`, key `['messages',conversationId]` | Older-first prepend = `getNextPageParam` for older + flattening pages oldest→newest. |
| `addSchoolConversations` reducer | query `queryFn` page fetch + first-page replace via React Query page list | Page 1 = fresh query; pages 2+ = `fetchNextPage`. |
| `addPaginatedMessages` reducer (dedupe by `_id`, prepend older) | `useMessages` page accumulation + dedupe in `select` | See data-model.md. |
| `addMessage` reducer (optimistic + inbound append) | `useSendMessage` optimistic `setQueryData` + `useSocketChat` inbound `setQueryData` | Append to newest page, dedupe by `_id`. |
| `updateConversationFromSocket` reducer (preview/timestamp/re-sort/upsert) | `useSocketChat` `updateConversation` handler → `setQueryData(['conversations','school',nodeId])` | Move-to-top + unread-flip + upsert; see data-model.md. |
| `setCurrentSchool` reducer | `useChatUIStore.setCurrentSchool` | Already in `chat-ui.store`. |
| `clearSchoolConversations` / refresh logic in `useConversations.ts` | `queryClient.invalidateQueries(['conversations','school',schoolId])` / `refetch` | Pull-to-refresh just refetches the first page. |
| `useSendMessage.ts` (`dispatch(addMessage)` + `socketSendMessage`) | `hooks/useSendMessage.ts` mutation | Optimistic update, then `socketService.sendMessage`, reconcile on confirm. |
| `useSocketMessages.ts` (`processedMessageIds` ref + `dispatch(addMessage)`) | `hooks/useSocketChat.ts` | Dedupe moves into the `setQueryData` updater (by `_id`), no manual `Set` ref needed. |
| `useConversations.ts` (manual page state, `isLoadingMore`, refresh refs) | `useSchoolConversations` | Replaced by React Query's `fetchNextPage` / `hasNextPage` / `isFetchingNextPage` / `refetch`. |
| `socket.ts` `socketSendMessage` thunk + Redux `socketMiddleware` | `services/socketService` emits + `store/socket.store` status | Constitution III: singleton stays React-free. |
| `components/screens/chat/ChatBody.tsx` (GiftedChat) | ported under `components/screens/chat/` | GiftedChat retained; `inverted`, `loadEarlier`/`onLoadEarlier` wired to `useMessages.fetchNextPage`. |
| `components/screens/conversation/ConversationList.tsx` (FlatList) | parent list inside `messages.tsx` | FlatList `onEndReached` → `fetchNextPage`; `refreshing` → `refetch`. |
| `types/conversation.ts` (`ConversationItem`, `ChatMessage`, `ConversationData`) | `types/chat.ts` zod schemas + inferred types | Validated at the api boundary (Constitution IV). |
