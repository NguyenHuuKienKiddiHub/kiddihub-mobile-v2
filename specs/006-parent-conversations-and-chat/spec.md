# Feature Specification: Parent Conversations and Chat

**Feature Branch**: `006-parent-conversations-and-chat`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Parent's school conversation list + real-time chat detail with pagination, seen, and typing indicators."

## User Scenarios & Testing *(mandatory)*

A parent uses the app to talk to the schools they are interested in. They open a list of
their conversations for a selected school, tap one to read the full thread, and exchange
messages with the school in real time. The experience must feel live: new inbound messages
appear instantly, the list reorders so the most active conversation is on top, and the parent
can scroll back through older history.

### User Story 1 - See and use school conversations live (Priority: P1)

A parent opens the messages area and sees the conversations for their currently selected
school, ordered newest activity first. They tap a conversation, read the thread, type a
message, and send it. While the screen is open, a reply from the school appears without any
manual refresh.

**Why this priority**: This is the core value of the feature — without a working list and a
live two-way thread there is no chat product. It is the minimum that delivers value on its own.

**Independent Test**: With one school selected and at least one existing conversation, open the
list, open a conversation, send a message, and have the school side reply; verify the sent
message appears immediately and the reply arrives live without refreshing.

**Acceptance Scenarios**:

1. **Given** a parent with a selected school that has conversations, **When** they open the
   messages area, **Then** the conversations are shown ordered by most recent activity first,
   each showing the last message preview and a relative timestamp.
2. **Given** the conversation list is shown, **When** the parent taps a conversation, **Then**
   the full message thread opens with the most recent messages visible at the bottom.
3. **Given** a conversation thread is open, **When** the parent types text and presses send,
   **Then** the message appears immediately in the thread as sent by the parent.
4. **Given** a conversation thread is open, **When** the school sends a message, **Then** the
   new message appears in the thread in real time, in correct chronological order, with no
   duplicate of any message already shown.
5. **Given** a conversation thread is open, **When** the same inbound message is delivered more
   than once, **Then** it is shown only once.

---

### User Story 2 - Older history, typing, seen, and live re-sorting (Priority: P2)

A parent scrolls back to read earlier messages, which load in pages and prepend above the
existing ones. While chatting, they see when the school is typing and whether their messages
have been seen. When a message arrives for any conversation (even one not currently open), the
list updates the preview and timestamp, moves that conversation to the top, and flags it as
unread.

**Why this priority**: These behaviors make the chat trustworthy and complete, but the product
is already usable without them. They build directly on top of P1.

**Independent Test**: In a conversation with more messages than one page, trigger "load older
messages" and verify earlier messages prepend without duplicating; observe a typing indicator
and a seen marker; send/receive on a background conversation and verify the list re-sorts and
shows it as unread.

**Acceptance Scenarios**:

1. **Given** a thread with more history than fits one page, **When** the parent requests older
   messages, **Then** the previous page of messages is prepended above the current ones in
   chronological order with no duplicates.
2. **Given** the parent has loaded the oldest available page, **When** they request older
   messages again, **Then** no further load is attempted and no error is shown.
3. **Given** a thread is open, **When** the school begins typing, **Then** a typing indicator is
   shown; **When** the school stops or sends, **Then** the indicator clears.
4. **Given** the parent has sent a message, **When** the school has seen it, **Then** the
   message is marked as seen.
5. **Given** the conversation list is visible and a message arrives for a conversation that is
   not currently open, **When** the event is received, **Then** that conversation's last-message
   preview and timestamp update, it moves to the top of the list, and it is shown as unread.
6. **Given** an unread conversation, **When** the parent opens it, **Then** it is marked as seen
   and the unread indicator is cleared.

---

### User Story 3 - Switch active school (Priority: P3)

A parent who follows more than one school switches the active school from a selector, and the
conversation list updates to show that school's conversations.

**Why this priority**: Convenience for multi-school parents. Single-school parents get full
value from P1/P2 without it.

**Independent Test**: With a parent following two schools, change the selected school in the
selector and verify the list replaces its contents with the newly selected school's
conversations.

**Acceptance Scenarios**:

1. **Given** a parent follows multiple schools, **When** they open the school selector, **Then**
   the schools they can switch between are listed with the current one indicated.
2. **Given** the selector is open, **When** the parent picks a different school, **Then** the
   conversation list reloads to show the newly selected school's conversations from the top,
   and that selection persists while navigating within the messages area.

---

### Edge Cases

- **Empty list**: A selected school with no conversations shows a friendly empty state, not a
  spinner or error.
- **No school selected**: When no school is selected yet, the list does not attempt to load and
  shows guidance to pick a school.
- **Send while offline / send fails**: An optimistically shown sent message must be reconciled
  when send fails or is retried, so the thread does not show a phantom or duplicated message.
- **Inbound message for the open conversation vs. another**: Must update the open thread when it
  matches and only update the list (preview/sort/unread) otherwise.
- **Same conversation in list and open thread simultaneously**: Opening it must clear unread
  without conflicting with a near-simultaneous inbound message.
- **Out-of-order or duplicate socket events**: Re-sorting and dedupe must remain correct.
- **Rapid school switching**: Switching schools quickly must not show a previous school's
  conversations or mix paginated results across schools.
- **Reconnect after a dropped connection**: On reconnect the open thread and the list should
  reflect any messages missed while disconnected.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST present, for the currently selected school, a list of the parent's
  conversations ordered by most recent activity first.
- **FR-002**: The conversation list MUST load in pages and support loading additional pages as
  the parent scrolls, stopping cleanly when no more pages exist.
- **FR-003**: Each conversation item MUST show a last-message preview, a relative timestamp, the
  counterpart's display identity, and an unread indication when applicable.
- **FR-004**: The system MUST allow the parent to support-to-refresh (or otherwise reload) the
  conversation list for the selected school.
- **FR-005**: Opening a conversation MUST display its message thread with the newest messages
  shown at the bottom.
- **FR-006**: Message history MUST load in pages; requesting older messages MUST prepend the
  previous page above existing messages in chronological order.
- **FR-007**: Messages MUST be de-duplicated by their unique message identifier so that a message
  delivered through more than one path (paginated fetch, optimistic send, live event) appears
  only once.
- **FR-008**: Sending a message MUST show it in the thread immediately (optimistically) before
  delivery is confirmed, and MUST reconcile that optimistic entry with the confirmed message.
- **FR-009**: The system MUST deliver inbound messages to an open thread in real time, in correct
  chronological order, without requiring a manual refresh.
- **FR-010**: The system MUST display a typing indicator for the open conversation while the
  counterpart is typing, and clear it when typing stops.
- **FR-011**: The system MUST indicate when the parent's sent messages have been seen by the
  counterpart.
- **FR-012**: Opening a conversation MUST mark it as seen and clear its unread indication.
- **FR-013**: On an inbound new-message or conversation-update event, the conversation list MUST
  update the affected item's last-message preview and timestamp, move it to the top, and flag it
  unread if it is not the currently open conversation.
- **FR-014**: The system MUST allow the parent to switch the active school, after which the list
  shows the newly selected school's conversations from the top.
- **FR-015**: The selected school MUST persist while the parent navigates within the messages
  area during a session.
- **FR-016**: List ordering, pagination state, and message history MUST be isolated per school
  and per conversation so switching schools or conversations never mixes data.
- **FR-017**: The system MUST present empty, loading, and "no school selected" states distinctly.
- **FR-018**: Messages and rich/last-message content MUST render any allowed inline formatting
  safely (formatted last-message previews and message bodies may contain markup).

### Key Entities *(include if feature involves data)*

- **Conversation (list item)**: One thread between the parent and a school. Key attributes: a
  unique conversation identifier; the owning node (school) and its identifier; counterpart
  display identity (name, avatar); last-message preview text; last-activity timestamp (drives
  ordering); a read/seen status (drives the unread indicator); optional contact context (e.g.
  phone). Conversations belong to exactly one school in this parent-facing feature.
- **Message**: One entry in a conversation thread. Key attributes: a unique message identifier
  (used for de-duplication and ordering keys); the conversation it belongs to; sender identity;
  text content (may contain inline formatting); optional attachment; sent timestamp; delivery/seen
  status. Messages belong to exactly one conversation.
- **Selected School**: The school whose conversations are currently shown. Key attributes:
  identifier, name, avatar. This is a session/UI selection, not part of the conversation data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: When the messages area is opened with a selected school that has conversations, the
  list is visible and correctly ordered (newest activity first) within 2 seconds on a normal
  connection.
- **SC-002**: A message sent by the parent appears in the open thread within 200 ms of pressing
  send (optimistic), and an inbound message appears in the open thread within 1 second of the
  counterpart sending it.
- **SC-003**: Across send, paginated history loads, and live events, no message is ever shown
  more than once (0 visible duplicates) in 100% of test threads.
- **SC-004**: When a message arrives for a conversation that is not open, the list reflects the
  new preview, new order (moved to top), and unread flag within 1 second, in 100% of cases.
- **SC-005**: Requesting older messages prepends the correct prior page in chronological order
  without losing scroll context, and stops cleanly at the start of history with no error, in
  100% of test runs.
- **SC-006**: Switching the selected school replaces the list with the new school's conversations
  with zero items from the previous school shown.
- **SC-007**: Opening an unread conversation clears its unread indicator within 1 second.

## Assumptions

- Conversations and messages are served by the existing backend with page-based pagination and a
  stable unique identifier per message.
- Real-time delivery, typing, and seen signals are available over the existing real-time channel
  (the same transport used for calls), keyed by conversation/node.
- This feature is the parent-facing surface; the consultant surface shares the same chat detail
  but is specified separately. Group calls, attachments composer, and message search are out of
  scope here.
- A parent has at least one associated school; the school selection mechanism and the parent's
  school membership are provided by upstream features.
- Timestamps are normalized to a comparable form for sorting; server time is authoritative for
  ordering when both client and server timestamps exist.
- Network connectivity may be intermittent; the design must degrade gracefully (graceful empty/
  error states, reconciliation of optimistic sends).
