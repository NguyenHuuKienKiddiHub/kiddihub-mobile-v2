# Feature Specification: Notifications and Push

**Feature Branch**: `011-notifications-and-push`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Notification inbox + push delivery (foreground/background/killed) + deep-link navigation + foreground suppression for the conversation currently being viewed."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse the notification inbox and mark items read (Priority: P1)

A signed-in parent or consultant opens their notification screen and sees a reverse-chronological,
paginated list of the notifications addressed to them (new messages, school care updates, system
notices). Each item shows a title, a short content preview, the sending school (when present), a
timestamp, and a read/unread indicator. Scrolling to the bottom loads the next page. Opening (or
explicitly marking) a notification flips it to read and updates the unread badge.

**Why this priority**: The inbox is the only part of this feature that delivers standalone value
without any device-level push integration. It can ship and be demoed on its own, and it is the
surface every other story funnels into. It also exercises the read-state and pagination contract
the rest of the feature depends on.

**Independent Test**: Sign in, open the notification screen, confirm the first page renders newest
first, scroll to trigger at least one additional page load with no duplicates, tap an unread item
and confirm it becomes read and the unread badge decreases. Fully testable with only the backend
list/read endpoints — no push delivery required.

**Acceptance Scenarios**:

1. **Given** a signed-in user with more than one page of notifications, **When** they open the
   notification screen, **Then** the most recent notifications appear first and a loading state is
   shown only until the first page resolves.
2. **Given** the user has scrolled to the end of the loaded list and more pages exist, **When** they
   reach the bottom, **Then** the next page is appended with no duplicated items and no items lost.
3. **Given** an unread notification is visible, **When** the user opens or marks it read, **Then**
   its unread indicator clears and the global unread badge count decreases by one.
4. **Given** the user has no notifications, **When** they open the screen, **Then** a clear empty
   state is shown instead of a perpetual spinner.
5. **Given** a notification carries a target (a conversation or a notification detail), **When** the
   user taps it inside the inbox, **Then** they are taken to the correct destination screen.

---

### User Story 2 - Receive push and deep-link to the right screen (Priority: P2)

The user receives a device push notification for a new message or a system notification while the
app is in the foreground, in the background, or fully killed. Tapping the push opens the app (cold
or warm) and lands directly on the screen the notification refers to: the relevant chat thread
(parent school chat or consultant conversation, with the correct role context), or the notification
screen. For this to work, the device is registered to receive push for the signed-in user when they
log in, and that registration is removed when they log out.

**Why this priority**: This is the core re-engagement loop, but it depends on the P1 inbox surfaces
existing as navigation destinations and is harder to test (requires real device delivery across
three app states). It is the second slice because it adds real value on top of a working inbox.

**Independent Test**: With a test build on a real device, log in (device becomes registered), send
a message from the other party while the app is backgrounded and then while killed; confirm a push
arrives in each state and that tapping it opens the exact chat thread for the right role. Log out
and confirm the device stops receiving push for that user.

**Acceptance Scenarios**:

1. **Given** the user has just logged in, **When** registration completes, **Then** the device is
   eligible to receive push for that user, and a permission prompt is shown the first time if the OS
   requires one.
2. **Given** the app is fully killed, **When** a message push arrives and the user taps it, **Then**
   the app cold-starts and opens the referenced chat thread (or notification screen) once the app is
   ready, without getting stuck on a default landing screen.
3. **Given** the app is backgrounded, **When** a push arrives and the user taps it, **Then** the app
   resumes and navigates to the referenced destination.
4. **Given** a push refers to a consultant conversation, **When** it is opened, **Then** the chat is
   shown in the consultant context (not the parent-school context), and vice-versa.
5. **Given** the user logs out, **When** logout completes, **Then** the device registration is
   removed so the user no longer receives push for that account on this device.
6. **Given** the push delivery token is rotated by the operating system, **When** the app next runs,
   **Then** the new token is re-registered for the signed-in user automatically.

---

### User Story 3 - Do not double-notify for the conversation being viewed (Priority: P3)

While the user is actively viewing a conversation, an incoming push for that same conversation does
not produce a foreground banner/sound, because the new message is already visible in the open chat.
Pushes for other conversations or for the notification screen are still shown normally.

**Why this priority**: A refinement that removes an annoying double-notification, but the app is
fully usable without it. It depends on both the push pipeline (P2) and live message rendering, so it
sequences last.

**Independent Test**: Open a chat thread, have the other party send a message to that same thread;
confirm no foreground banner/sound appears while the message still arrives in the open thread. Then,
while on the same thread, receive a push for a different conversation and confirm it IS shown.

**Acceptance Scenarios**:

1. **Given** the user is viewing conversation A in the foreground, **When** a push for conversation A
   arrives, **Then** no foreground banner or sound is presented and the message simply appears in the
   open thread.
2. **Given** the user is viewing conversation A, **When** a push for conversation B arrives, **Then**
   a foreground notification is presented as normal.
3. **Given** the user navigates away from conversation A, **When** a later push for conversation A
   arrives, **Then** the foreground notification is presented again.
4. **Given** the user is on the conversation-list screen for a school, **When** a push targeting that
   same school context arrives, **Then** the foreground notification is suppressed.

---

### Edge Cases

- The OS notification permission is denied or revoked: the inbox and in-app navigation must still
  work; only device-level push delivery is unavailable.
- A push arrives with missing or malformed target data (no conversation reference, unknown screen
  type): opening it falls back to a safe default (the notification screen or app home) instead of
  crashing or dead-ending.
- A push is tapped before the app's navigation is ready (cold start): the deep link is honored once
  the app becomes ready rather than being dropped.
- Two pushes for the same notification are delivered (retry/duplicate): the inbox shows it once;
  read-state remains consistent.
- The user logs out while a push is in flight or while viewing the inbox of the previous account:
  the previous account's notifications are not shown to the next user on the same device.
- Token registration fails (network/backend error) at login: the failure is non-fatal to login, and
  registration is retried (e.g., on next launch or token refresh).
- Marking read fails on the server: the unread indicator does not falsely report success
  indefinitely; the change reconciles with the server's truth.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present each signed-in user a notification list scoped to that user,
  ordered most-recent-first.
- **FR-002**: System MUST paginate the notification list and load additional pages on demand without
  duplicating or dropping items already shown.
- **FR-003**: System MUST display, for each notification, at minimum a title, a content preview, an
  optional sending-school label, a timestamp, and a read/unread state.
- **FR-004**: Users MUST be able to mark an individual notification as read, and the list and unread
  badge MUST reflect that change.
- **FR-005**: System MUST expose an unread count suitable for a badge, derived from notification
  read-state.
- **FR-006**: System MUST register the device to receive push notifications for the signed-in user
  upon successful login (associating the device with the user), prompting for OS permission the
  first time when required.
- **FR-007**: System MUST remove the device's push registration for the user upon logout so the user
  no longer receives push on that device.
- **FR-008**: System MUST detect when the operating system rotates the push delivery token and
  re-register the new token for the signed-in user without user action.
- **FR-009**: System MUST receive and act on push notifications in all three app states: foreground,
  background, and fully killed.
- **FR-010**: System MUST, when a push is opened, navigate to the destination indicated by the
  notification: a chat thread, distinguishing parent-school context from consultant context, or the
  notification screen; with a safe fallback when the target is missing or unknown.
- **FR-011**: System MUST honor a push deep link that was tapped during a cold start, applying the
  navigation once the app is ready rather than discarding it.
- **FR-012**: System MUST, in the foreground, suppress presenting a notification banner/sound for a
  conversation the user is currently viewing (or for the conversation-list of the school context
  currently being viewed), while still presenting notifications for other targets.
- **FR-013**: System MUST not show notifications belonging to a previous signed-in user after logout
  or account switch on the same device.
- **FR-014**: System MUST treat token registration and push-permission failures as non-fatal to the
  primary app flows (login, browsing, chat).
- **FR-015**: System MUST distinguish a message/chat notification category from a general
  notification category for presentation and routing purposes.

### Key Entities *(include if feature involves data)*

- **Notification**: An item addressed to a user. Attributes: identifier, category/type, title,
  content preview, optional associated school (id + name), creation timestamp, read/unread status,
  and an optional navigation target (e.g., a conversation reference or a screen indicator).
- **Notification Page**: A slice of the user's notifications plus pagination metadata (current page,
  page size, total count, total pages) used to drive incremental loading.
- **Device Push Registration**: The association between a device (device identifier + push delivery
  token) and the signed-in user, used by the backend to route push to the right device(s).
- **Push Payload**: The data carried by an incoming push: presentation fields (title/body) and
  routing fields (screen type, conversation reference, role/context, optional notification id).
- **Viewing Context**: The user's current on-screen target (active conversation, or active
  conversation-list school context) used to decide foreground suppression.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The first page of the notification inbox is visible within 2 seconds of opening the
  screen on a normal connection.
- **SC-002**: Loading additional pages produces zero duplicate and zero missing items across the
  fully scrolled list.
- **SC-003**: Tapping a push opens the correct destination screen in at least 99% of taps across
  foreground, background, and killed states, with no observed dead-ends or crashes.
- **SC-004**: Marking a notification read updates its visible state and the unread badge within 1
  second.
- **SC-005**: For a conversation the user is actively viewing, zero foreground banners/sounds are
  presented for that conversation, while notifications for other targets are still presented.
- **SC-006**: After logout, the device receives zero further pushes for the logged-out account, and
  the previous account's notifications are no longer visible.
- **SC-007**: A cold-start push tap reliably lands on the intended screen once the app is ready, with
  no case of being stranded on a default landing screen.

## Assumptions

- A backend already provides a per-user notification list with pagination metadata, a means to mark
  an item read, and endpoints to register and de-register a device push token for a user; this
  feature consumes those rather than defining them.
- Notification payloads include enough routing data (screen type and a conversation reference or
  notification id) to deep-link; payloads originate from the backend and are outside this feature's
  control.
- A stable per-device identifier is available to key the device registration.
- The chat thread screens, the parent and consultant notification screens, and role detection
  already exist as navigation destinations (delivered by prior features); this feature only routes
  into them.
- Whether a push is presented while the app is in the background or killed is governed by the OS and
  the backend payload; in-app foreground presentation and suppression are this feature's
  responsibility.
- This feature provides the device push-token registration that the call/VoIP feature relies on for
  routing call invitations to the right device.
- Native iOS and Android only; no web target.
