# Feature Specification: Realtime Socket Lifecycle

**Feature Branch**: `008-realtime-socket-lifecycle`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "The realtime connection lifecycle and event fan-out (chat + call signaling): the app keeps one authenticated realtime connection while logged in, auto-reconnects, identifies the user, reports foreground/background state so the backend decides push, joins/leaves the relevant rooms, and delivers chat and call events to the rest of the app — without any global middleware coupling."

## User Scenarios & Testing *(mandatory)*

The app needs a single, always-on realtime channel that the rest of the product (chat lists,
chat threads, and incoming-call handling) listens to. Today this channel is the only way the
app learns about new messages, conversation previews, typing, seen status, and incoming calls.
The channel must come up automatically when a user is logged in, survive flaky networks by
reconnecting, tell the backend who the user is and whether the app is in the foreground (so the
backend can decide whether to also send a push/VoIP notification), and shut down cleanly on
logout. It is a foundation that other features depend on; it has no screen of its own.

### User Story 1 - Stay connected while logged in (Priority: P1)

While a user is logged in, the app maintains exactly one authenticated realtime connection and
automatically restores it after network drops, app backgrounding, or server hiccups — without the
user doing anything.

**Why this priority**: Every realtime feature (live messages, conversation previews, incoming
calls) is dead without a live connection. A single, resilient, authenticated connection is the
minimum that makes any realtime behavior possible, so it must exist first and on its own.

**Independent Test**: Log in, confirm the connection reports "connected"; toggle airplane mode off
and on (or kill/restore Wi-Fi) and confirm the connection drops and then comes back to "connected"
automatically, and that the user is still recognized by the backend (still receives a test
message/call) after the reconnect — all without logging in again.

**Acceptance Scenarios**:

1. **Given** a user has just logged in, **When** authentication completes, **Then** the app opens a
   realtime connection and the observable connection status becomes "connecting" then "connected".
2. **Given** the connection is live, **When** the network is interrupted and later restored, **Then**
   the app reconnects automatically and re-establishes the user's identity so realtime events keep
   arriving, with no user action and no duplicate connection.
3. **Given** the app was opened with no logged-in user, **When** the app starts, **Then** no realtime
   connection is opened until a user logs in.
4. **Given** a user is logged in with a live connection, **When** another part of the app reads the
   connection status, **Then** it always reflects the true current state (disconnected / connecting /
   connected).

---

### User Story 2 - Backend knows who I am and whether the app is in front (Priority: P2)

As soon as the connection is up — and again after every reconnect — the app tells the backend which
user this connection belongs to and whether the app is currently in the foreground or background, so
the backend can correctly route incoming calls (silent in-app alert when foreground vs. push/VoIP
notification when backgrounded) and presence.

**Why this priority**: Without identifying the user, the backend cannot deliver targeted call/chat
events to this connection at all; without an accurate foreground/background signal, calls arrive
twice (in-app and push) or not at all when the app is backgrounded. This builds directly on US1 and
is required for correct call delivery, but a bare connection (US1) already delivers value.

**Independent Test**: Log in, then on the backend confirm this connection is registered to the
correct user. Move the app to the background and confirm the backend now sees the app as
"background"; bring it to the foreground and confirm it flips to "active". Force a reconnect while
backgrounded and confirm the backend still sees the user as identified and as "background".

**Acceptance Scenarios**:

1. **Given** the connection becomes connected, **When** identity has been established, **Then** the
   app reports the current user's identity so the backend can target this connection with their
   events.
2. **Given** the connection is live and the user is identified, **When** the app moves between
   foreground and background, **Then** the app reports the new app state to the backend each time it
   changes.
3. **Given** the app is in the background, **When** the connection drops and reconnects, **Then** the
   app re-reports both the user identity and the current "background" app state, so the backend
   continues to send a push/VoIP notification for incoming calls instead of a silent in-app alert.
4. **Given** the app is in the foreground, **When** a call comes in, **Then** the backend can rely on
   the reported "active" state to deliver an in-app alert rather than a redundant push.

---

### User Story 3 - Join the right rooms and leave cleanly on logout (Priority: P3)

The app subscribes the connection to the specific conversation and the school/organization "nodes"
the user cares about so it only receives relevant events, switches subscription when the user opens a
different conversation, and tears the connection down completely on logout so a later user never
inherits the previous user's stream.

**Why this priority**: Room targeting reduces noise and makes previews/threads update correctly, and
clean teardown prevents cross-account leakage. It refines US1/US2 rather than enabling them, so it is
lowest priority — the connection and identity already work without it.

**Independent Test**: With two conversations, open conversation A and confirm its live events arrive;
open conversation B and confirm A's room is left and B's events now arrive. Join the user's
school/organization nodes and confirm node-scoped preview updates arrive. Log out and confirm the
connection is fully closed and no further events arrive; log in as a different user and confirm only
the new user's events arrive.

**Acceptance Scenarios**:

1. **Given** a live connection, **When** the user opens a conversation, **Then** the app joins that
   conversation's room and starts receiving its live events.
2. **Given** the app is subscribed to conversation A, **When** the user opens conversation B, **Then**
   the app leaves A and joins B (no double subscription, no missed B events).
3. **Given** the user belongs to one or more schools/organizations, **When** the connection is live,
   **Then** the app joins each corresponding node so node-scoped preview/notification events arrive,
   and re-joins them after a reconnect.
4. **Given** a live, identified connection, **When** the user logs out, **Then** the connection is
   closed completely, all joined rooms/nodes are forgotten, and the connection status returns to
   "disconnected".

---

### Edge Cases

- **No auth / expired session**: If there is no valid session (never logged in, or token expired),
  the app MUST NOT open a connection; if a session expires while connected, the connection is torn
  down like a logout.
- **Rapid reconnect storms**: Repeated network flaps must not produce multiple parallel connections;
  exactly one connection exists at any time, and a connect request while already connected is a
  no-op (other than (re)joining a requested room).
- **Reconnect mid-conversation**: After a reconnect, the app re-identifies, re-reports app state, and
  re-joins the conversation/nodes it was in, so the user does not silently stop receiving events.
- **Backgrounded reconnect**: Reconnecting while the app is in the background must report "background"
  (not a stale "active"), so the backend still sends a push for an incoming call.
- **Logout during an active reconnect attempt**: Teardown must win — the in-flight connection is
  abandoned and no events are delivered to the logged-out user's session.
- **Duplicate inbound events**: The same message/event arriving more than once (e.g. via room + node
  fan-out, or a redelivery after reconnect) must not produce duplicates in what the user sees.
- **Event for a non-current conversation**: An inbound message for a conversation the user is not
  currently viewing must still update that conversation's preview/unread state, not the open thread.
- **Identity changes without full logout** (account switch): The previous user's identity/rooms must
  be dropped before the new user's are established on the same lifecycle.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST open the realtime connection only after a valid authenticated session
  exists, and MUST NOT open it for an unauthenticated or expired session.
- **FR-002**: The system MUST maintain at most one realtime connection at any time for the logged-in
  user (no parallel/duplicate connections).
- **FR-003**: The system MUST automatically reconnect after transient disconnects (network loss,
  server restart, backgrounding) without requiring the user to re-authenticate.
- **FR-004**: On every successful (re)connect, the system MUST re-establish the user's identity with
  the backend so the connection continues to receive that user's targeted events.
- **FR-005**: On every successful (re)connect, the system MUST re-report the current application state
  (foreground vs. background) to the backend.
- **FR-006**: The system MUST report a change in application state (foreground ⇄ background) to the
  backend whenever it changes while connected, so the backend can decide whether to send a push/VoIP
  notification for incoming calls.
- **FR-007**: The system MUST be able to join and leave a specific conversation's room, switching the
  active conversation so that only one conversation room is the "current" one at a time.
- **FR-008**: The system MUST be able to join the school/organization node(s) the user belongs to, and
  MUST re-join them after a reconnect.
- **FR-009**: Joining a room or node MUST be idempotent — re-requesting a join for a room/node already
  joined MUST NOT create duplicate subscriptions.
- **FR-010**: The system MUST deliver inbound chat events to the rest of the app: new message, updated
  conversation preview (parent and consultant variants), typing indicator, and seen/read status.
- **FR-011**: The system MUST deliver inbound call-signaling events to the call subsystem: incoming
  call, cancelled, rejected, ended, and timeout.
- **FR-012**: The system MUST expose an observable connection status (at minimum: disconnected,
  connecting, connected) that other parts of the app can read and react to.
- **FR-013**: The system MUST disconnect and fully reset (status, joined rooms/nodes, identity) on
  logout or session expiry, so no events of a previous user reach a later session.
- **FR-014**: The connection lifecycle MUST be owned at the application root, not by any individual
  screen, so it is not torn down or re-created when screens mount/unmount.
- **FR-015**: Inbound events MUST be de-duplicated so the same logical message/event delivered more
  than once does not appear twice to the user.
- **FR-016**: An inbound message for a conversation that is not currently open MUST update that
  conversation's preview and unread indicator without disturbing the currently open thread.
- **FR-017**: The system MUST allow other parts of the app to send realtime actions over the
  connection (send message, typing, mark seen, join/leave conversation, join node) only while
  connected; actions issued while disconnected MUST be safely ignored or deferred rather than
  causing errors.

### Key Entities *(include if feature involves data)*

- **Realtime Connection**: The single logical channel between the app and the realtime backend.
  Attributes: status (disconnected/connecting/connected), the identity it is bound to, the current
  conversation room, the set of joined nodes, and the last-reported app state.
- **Connection Identity**: The logged-in user this connection represents; used by the backend to
  target the user's chat and call events to this connection.
- **App State Signal**: Foreground ("active") vs. background; reported to the backend so it can choose
  in-app alert vs. push/VoIP notification for calls.
- **Conversation Room**: The subscription scope for a single conversation's live events (messages,
  typing, seen).
- **Node Subscription**: A school/organization-scoped subscription that delivers preview/notification
  events relevant to the user.
- **Inbound Event**: A delivered realtime event, either chat-class (new message, conversation/consultant
  preview update, typing, seen) or call-class (incoming, cancelled, rejected, ended, timeout).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a successful login, the connection reaches "connected" within 5 seconds on a
  normal network, with no user action.
- **SC-002**: After a transient network drop is restored, the connection returns to "connected" and
  resumes receiving the user's events within 10 seconds, 100% of the time, without re-login.
- **SC-003**: At all times there is exactly one active connection per logged-in user — never zero
  while logged in (after the initial connect) and never more than one.
- **SC-004**: On every reconnect, the user identity and current app state are re-reported before any
  call event is expected — measured as: 0 incoming calls missed due to a lost identity after reconnect.
- **SC-005**: When the app is backgrounded, the backend's view of the app state matches "background"
  within 2 seconds of backgrounding (so incoming calls are delivered as push/VoIP, not silent
  in-app alerts), and matches "active" within 2 seconds of foregrounding.
- **SC-006**: Switching the open conversation results in events for the new conversation arriving and
  events for the old conversation no longer arriving on the open thread, with 0 duplicate or
  cross-conversation messages shown.
- **SC-007**: After logout, 0 realtime events from the previous user are delivered to the app, and the
  connection status is "disconnected".
- **SC-008**: No duplicate message is shown to the user even when the same event is delivered more
  than once (0 visible duplicates across reconnect/redelivery scenarios).

## Assumptions

- A valid authenticated session (from the authentication feature) is the single trigger for opening
  the connection; this feature does not perform login itself.
- The realtime backend is the same notifications service the legacy app connects to, and it accepts an
  identity signal, an app-state signal, conversation room join/leave, and node join, and emits the
  chat and call events enumerated in the requirements.
- Chat event consumers (conversation list and thread cache behavior) are specified in the parent-chat
  and consultant-inbox features; call event consumers (incoming-call handling and UI) are specified in
  the call features. This feature only guarantees correct, de-duplicated delivery to them.
- The backend, not the app, decides whether to also send a push/VoIP notification; the app's only
  obligation is to keep the reported user identity and app state accurate.
- Exactly one connection per device session is sufficient; multiplexing chat and call signaling onto
  that single connection (rather than separate channels) is acceptable and matches the existing
  backend.
- Foreground/background is a sufficient granularity for the app-state signal; finer states (e.g.
  "inactive") may be treated as background for push purposes.
- The user belongs to a known, bounded set of schools/organizations whose node subscriptions can be
  joined on connect.
