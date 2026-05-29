# Implementation Plan: Realtime Socket Lifecycle

**Branch**: `008-realtime-socket-lifecycle` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-realtime-socket-lifecycle/spec.md`

## Summary

Re-architect the socket.io connection lifecycle and event fan-out (chat + call signaling) onto the V2
stack, removing the Redux coupling. The legacy app drove the socket two ways at once: a Redux
`socketMiddleware` (`store/socket.ts`) translated dispatched actions into `socketService` method
calls and registered a single `setMessageCallback`, while the `socketService` singleton itself
reached back into the Redux `store.dispatch(...)` to mutate `conversationsSlice` on inbound events.
Connection was triggered ad-hoc from chat hooks (`useSocketChat`/`useSocketMessages`) that mounted
inside components.

In V2, `services/socketService.ts` stays a framework-agnostic singleton (Constitution III) but is
fully de-Reduxed: it no longer imports the store or any slice, it reads the URL from `lib/env.ts`,
writes connection status into `store/socket.store.ts`, and fans inbound events out through registered
callbacks — chat callbacks perform `queryClient.setQueryData` surgery (owned by specs 006/007) and
call callbacks delegate to `services/incomingCallService` (spec 010). The Redux middleware is replaced
by `hooks/useSocketLifecycle.ts`, mounted once in `app/_layout.tsx` (never in a screen that may
remount): it connects when `auth.store` reports a valid session, disconnects on logout/expiry, and
listens to React Native `AppState` to call `socketService.reportAppState`. Re-identify and re-emit
app state on reconnect happen inside the singleton's `connect` handler so they survive network flaps
regardless of React's mount state.

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x, Expo SDK 54 (New
Architecture ON).

**Primary Dependencies**: `socket.io-client` (the transport, KEPT), the `services/socketService`
singleton, `store/socket.store.ts` (`zustand`) for observable status, `store/auth.store.ts`
(`zustand` + `immer` + persist) as the connect/disconnect trigger, `@tanstack/react-query`
(`queryClient` is the destination of chat events — but only inside the chat hooks of specs 006/007,
not inside the singleton), `expo-router` (the lifecycle hook lives in `app/_layout.tsx`), and React
Native `AppState` for the foreground/background signal. `lib/env.ts` (zod-validated) provides the
notifications URL. `react-hook-form`/`zod` are not used by this infrastructure feature except for the
existing env schema.

**Storage**: None new. Connection status and joined-node list are in-memory in `store/socket.store.ts`
(intentionally NOT persisted — a fresh process must start "disconnected"). The auth token that gates
connection is read from the persisted `auth.store`.

**Testing**: Hook test for `useSocketLifecycle` (connect-on-valid-session, disconnect-on-logout,
AppState change → `reportAppState`) with a mocked `socketService`; unit tests for `socketService`
connect/disconnect idempotency, reconnect re-identify + re-report, room switch, and event-callback
fan-out using a mocked `socket.io-client`. Manual acceptance against spec.md (airplane-mode reconnect,
background reconnect, logout teardown, account switch).

**Target Platform**: iOS + Android only (no web), dev-client builds (never Expo Go).

**Project Type**: Mobile app (Expo Router) with a remote REST API + a shared socket.io realtime
channel multiplexing chat and call signaling.

**Performance Goals**: Connect-to-connected < 5 s on a normal network (SC-001); reconnect-to-resumed
< 10 s (SC-002); app-state propagation < 2 s (SC-005). Lifecycle work is event-driven, not polled — no
steady-state CPU cost.

**Constraints**: Exactly one connection per logged-in session, never more (SC-003); identity + app
state re-reported on every reconnect before call events (SC-004); 0 events leak across logout/account
switch (SC-007); 0 visible duplicate events (SC-008). The singleton must run with NO React and NO
store-library types in its public signatures so it works in headless/background JS.

**Scale/Scope**: One singleton (de-Reduxed), one lifecycle hook (mounted in the root layout), one
status store (already scaffolded), plus thin event-callback registration consumed by specs 006/007
(chat) and 010 (calls). Removes `store/socket.ts` (middleware) and the legacy `useSocketChat` /
`useSocketMessages` wiring.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. The socket layer holds NO
  server lists. Connection status / joined nodes (ephemeral client state) live in
  `store/socket.store.ts`. Inbound chat events do not populate a Zustand cache; they are forwarded to
  the chat hooks (specs 006/007) which mutate the React Query cache via `queryClient.setQueryData`.
  This deliberately reverses the legacy anti-pattern where `socketService` dispatched into
  `conversationsSlice`.
- **II. File-Based Routing via Expo Router** — PASS. No navigator trees and no new routes. The only
  routing touch is mounting `useSocketLifecycle()` inside `app/_layout.tsx`; any imperative navigation
  resulting from a call event is owned by the call subsystem via the global `router` (spec 010).
- **III. Framework-Agnostic Singletons for Side-Effectful Subsystems** — PASS. `socketService` is a
  plain singleton with NO React and NO store-library coupling in its signatures. It reads auth via
  `useAuthStore.getState()` and writes status via `useSocketStore.getState().setStatus(...)`
  (the allowed `getState()/setState()` pattern), and exposes plain callback-registration methods for
  chat/call consumers. This lets it run in headless/background JS where no component tree exists. The
  lifecycle hook is the thin React adapter; the singleton itself never imports React or React Query.
- **IV. Validated Config & Typed Boundaries** — PASS. The notifications URL comes from `lib/env.ts`
  (zod-validated, fail-fast), replacing the legacy `import { NOTI_URL } from '@env'` with its
  hard-coded `'https://noti.kiddihub.site'` fallback. Inbound event payload shapes are typed via the
  `ServerToClientEvents` / `ClientToServerEvents` interfaces (ported), and chat events are validated at
  the React Query boundary by specs 006/007 before entering the cache. `strict` TypeScript; any
  remaining `any` (legacy notification/consultant payloads) carries an inline justification.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS (no native module added here).
  `socket.io-client` is pure JS. Platform divergence (CallKit vs Notifee) belongs to the call feature;
  this feature only forwards the `call:*` events. The single shared connection is used for both chat
  and calls, matching the existing backend.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/008-realtime-socket-lifecycle/
├── plan.md          # This file
├── spec.md          # WHAT/WHY (technology-agnostic)
└── research.md      # (optional) reconnect/identify ordering + legacy-event → consumer mapping
```

### Source Code (repository root)

```text
app/
└── _layout.tsx                   # EXISTING — already calls useSocketLifecycle() at the root (owns the lifecycle)

hooks/
└── useSocketLifecycle.ts         # EXISTING stub — connect-on-valid-session, AppState → reportAppState, disconnect on logout

services/
├── socketService.ts              # EXISTING stub — flesh out: io(env.notiUrl), handlers, identify, rooms, nodes, event fan-out
└── incomingCallService.ts        # EXISTING — destination for call:* events (spec 010 implements handling)

store/
├── socket.store.ts               # EXISTING — observable status (disconnected/connecting/connected) + joinedNodes
└── auth.store.ts                 # EXISTING — isSessionValid() drives connect/disconnect

lib/
├── env.ts                        # EXISTING — zod-validated notiUrl (replaces @env NOTI_URL)
└── query-client.ts               # EXISTING — queryClient that chat hooks (006/007) mutate from socket events

# Consumers (NOT implemented here; this feature only guarantees delivery):
#   hooks/useSocketChat.ts        # spec 006/007 — registers chat callbacks → queryClient.setQueryData
#   services/incomingCallService  # spec 010 — receives call:* events
```

**Structure Decision**: Mobile app on Expo Router. Every file this feature touches already exists as a
scaffolded stub; the work is to fill `services/socketService.ts` and `hooks/useSocketLifecycle.ts`,
keep `store/socket.store.ts` as the status surface, and expose typed callback-registration for the
chat (006/007) and call (010) consumers. No new top-level directories are introduced. The legacy
`store/socket.ts` (middleware + action creators) and the legacy `useSocketChat`/`useSocketMessages`
component-mounted connect wiring are NOT ported.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `store/socket.ts` `socketMiddleware` (action → `socketService.*`) | `hooks/useSocketLifecycle.ts` + direct `socketService` method calls from feature hooks | Constitution III: no Redux middleware. Lifecycle is a root-mounted hook; chat emits are plain singleton calls from 006/007. |
| `store/socket.ts` action creators (`socketConnect`/`socketDisconnect`/`socketJoinConversation`/`socketSendMessage`/`socketSendTyping`/`socketJoinNode`/`socketJoinSchoolNodes`) | direct `socketService.connect/disconnect/joinConversation/sendMessage/sendTyping/joinNode/joinSchoolNodes` | Action-creator indirection removed; callers invoke the singleton directly. |
| `socketMiddleware` `setMessageCallback(... store.dispatch(addMessage))` | `socketService.on('newMessage', cb)` registered by `hooks/useSocketChat.ts` → `queryClient.setQueryData` | Inbound message goes to the React Query cache (specs 006/007), not a slice. |
| `socketService.connect()` reading `NOTI_URL` from `@env` with `'https://noti.kiddihub.site'` fallback | `socketService.connect()` reading `env.notiUrl` from `lib/env.ts` | Constitution IV: validated config, no `@env`, no hard-coded URL. |
| `socketService` `store.dispatch(updateConversationFromSocket(...))` inside `updateConversation` handler | forward to a registered `updateConversation` callback (spec 006 cache updater) | Singleton de-Reduxed; no store import. |
| `socketService` `store.dispatch(updateConsultantConversationFromSocket(...))` inside `updateConsultantConversation` handler | forward to a registered `updateConsultantConversation` callback (spec 007 cache updater) | Same de-Reduxing for the consultant variant. |
| `socketService` `on('connect')` re-emit `user:identify` + `user:state`, re-join pending/current conversation | KEPT verbatim inside `socketService` `connect` handler | Re-identify + re-report + re-join on every reconnect (FR-004/FR-005/SC-004); lives in the singleton so it survives without React. |
| `socketService.identify(userId)` (`user:identify`) | KEPT; `userId` sourced from `useAuthStore.getState()` / profile (spec 005) | Idempotent on unchanged id (FR-009-style). |
| `socketService.reportAppState('active'|'background'|'inactive')` (`user:state`) | KEPT; called by `useSocketLifecycle` AppState listener (foreground='active', else 'background') | FR-006/SC-005; "inactive" folded to background for push. |
| `socketService.joinConversation` / `leaveConversation` / `currentConversation` / `pendingConversation` | KEPT (room switch + pending-on-reconnect), minus the `store.dispatch` side effects | FR-007; unread/preview flips move to the cache updater in 006/007. |
| `socketService.joinNode` / `joinSchoolNodes` / `joinedNodes` Set + `isNodeJoined` | KEPT; mirror joined nodes into `store/socket.store.ts.addJoinedNode` for observability | FR-008/FR-009; re-join on reconnect. |
| `socketService.on('call:incoming'|'cancelled'|'rejected'|'ended'|'timeout')` → `incomingCallCallback`/`callCancelledCallback` | KEPT; forward to `services/incomingCallService` (spec 010) | FR-011; call signaling delivery only. |
| `socketService.isConnected()` boolean | `store/socket.store.ts.status` ('disconnected'/'connecting'/'connected') as the observable surface; `isConnected()` retained internally for emit-guards | FR-012/FR-017; status set in `connect`/`connect`-success/`disconnect` handlers. |
| `socketService.disconnect()` (socket.disconnect + null + clear currentConversation) | KEPT + `useSocketStore.getState().reset()` (status + joinedNodes) | FR-013/SC-007; full teardown on logout/expiry. |
| `hooks/useSocketMessages.ts` (`processedMessageIds` ref dedupe + `dispatch(addMessage)`) | dedupe moves into the spec-006/007 `setQueryData` updater (by message `_id`); not a socket-layer concern | FR-015/SC-008; this feature only guarantees single delivery + lets consumers dedupe. |
| `useSocketChat` connecting on component mount (`dispatch(socketConnect(null))`) | connection owned by `app/_layout.tsx` via `useSocketLifecycle` | FR-014; never connect from a remountable screen. |
| `store/slices/socketSlice.ts` (legacy `useSocketChat` duplicate) | removed | Folded into the lifecycle hook + feature chat hooks. |
| `ServerToClientEvents` / `ClientToServerEvents` interfaces in legacy `socketService` | ported alongside `services/socketService.ts` (or a colocated `socket.types.ts`) | Typed event boundary (Constitution IV). |
