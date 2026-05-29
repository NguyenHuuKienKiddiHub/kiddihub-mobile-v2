# Feature Specification: Navigation Shell and Auth Guard

**Feature Branch**: `004-navigation-shell-and-auth-guard`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Group structure with auth guard + role-based initial route (routed placeholders + redirects, no real screens)."

## User Scenarios & Testing *(mandatory)*

This feature establishes the app's navigation skeleton: the gate that decides whether a
person sees the signed-out area or the signed-in area, which landing area each role sees,
how the call experience is presented, and which destinations are reachable via deep link.
The actual screens (login form, message lists, chat, report, call UI) are out of scope and
remain placeholders; this feature delivers the routing contract those screens will later fill.

### User Story 1 - Land on the right starting place (Priority: P1)

As a person opening the app, I am taken to the correct starting screen based on whether I
have a valid session and what role I am: an unauthenticated person lands on the login
screen; an authenticated parent lands on their Messages area; an authenticated consultant
lands on their Inbox area.

**Why this priority**: This is the foundational behaviour of the entire app. Without a
correct gate and role landing, every other screen is unreachable or shown to the wrong
audience. It is the minimum viable shell.

**Independent Test**: Launch the app in three states — no stored session, a stored valid
parent session, a stored valid consultant session — and confirm the landing destination in
each case without touching any feature screen.

**Acceptance Scenarios**:

1. **Given** no valid session exists, **When** the app finishes starting up, **Then** the
   person is shown the login screen and cannot reach any signed-in area.
2. **Given** a valid session for a parent, **When** the app finishes starting up, **Then**
   the person lands on the Messages area.
3. **Given** a valid session for a consultant, **When** the app finishes starting up,
   **Then** the person lands on the Inbox area.
4. **Given** a person is on the login screen and already has a valid session, **When** the
   gate evaluates, **Then** they are redirected into the signed-in area rather than shown login.
5. **Given** a person signs out from within the app, **When** the session becomes invalid,
   **Then** they are returned to the login screen and the signed-in areas become unreachable.

---

### User Story 2 - Call presented fullscreen over everything (Priority: P2)

As a person on a call, the call experience covers the entire screen on top of whatever I was
doing, and I cannot accidentally dismiss it with a back gesture.

**Why this priority**: Calls can arrive over any screen (including from a killed-app push)
and must not be swipe-dismissed mid-call. This is a distinct, demonstrable behaviour but
depends on the shell existing, so it is P2.

**Independent Test**: From any signed-in screen, trigger navigation to the call destination
and confirm it appears as a fullscreen overlay and that the back/swipe-to-dismiss gesture
does not close it.

**Acceptance Scenarios**:

1. **Given** the person is on any signed-in screen, **When** the call destination is opened,
   **Then** it presents as a fullscreen overlay above the current screen.
2. **Given** the person is on the call screen, **When** they perform the platform back/dismiss
   gesture, **Then** the call screen is not dismissed by the gesture.
3. **Given** the app was killed and a call is opened from a push, **When** the app finishes
   starting up, **Then** the call destination can be presented over the resolved landing area.

---

### User Story 3 - Deep links resolve with typed parameters (Priority: P3)

As a person tapping a notification or link, I am taken directly to the specific chat, report,
or call it refers to, with the right identifiers carried through to that destination.

**Why this priority**: Deep linking improves re-engagement and is required by push handling,
but the in-app flows work without it, so it is P3.

**Independent Test**: Open each deep link (a chat conversation, a report for a conversation,
a call by id) and confirm the matching destination opens and receives the correct identifier.

**Acceptance Scenarios**:

1. **Given** a deep link to a chat conversation, **When** it is opened, **Then** the chat
   destination opens carrying that conversation identifier (and an optional node-type hint
   when present).
2. **Given** a deep link to a report for a conversation, **When** it is opened, **Then** the
   report destination opens carrying that conversation identifier.
3. **Given** a deep link to a call, **When** it is opened, **Then** the call destination opens
   fullscreen carrying that call identifier (and an optional role hint when present).
4. **Given** a deep link whose identifier is missing or malformed, **When** it is opened,
   **Then** the person sees a not-found fallback instead of a broken screen.

---

### Edge Cases

- **Session restoration in progress**: While the stored session is still being loaded at
  startup, the app must not flash the login screen before redirecting an authenticated person.
  The launch indicator (splash) stays until the session state is known.
- **Session expires while signed in**: If the session passes its expiry while the app is
  running, the gate must treat the person as signed out at the next evaluation and return them
  to login.
- **Role unknown while profile loads**: If the role cannot yet be determined (profile not
  loaded), the person must land on a sensible default area rather than a blank or error state.
- **Deep link arriving before the gate resolves**: A deep link that targets a signed-in
  destination while the session is invalid must resolve to login, not the requested screen.
- **Unknown route**: Navigating to a path that matches no destination shows a not-found
  fallback with a way back to the app's home.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST partition all destinations into a signed-out area and a signed-in
  area, with movement between them controlled solely by session validity.
- **FR-002**: The app MUST defer rendering of any area until the stored session state has been
  restored, showing the launch indicator until then, so an authenticated person never briefly
  sees the login screen.
- **FR-003**: When no valid session exists, the app MUST present the login screen and MUST
  prevent access to any signed-in destination.
- **FR-004**: When a valid session exists and the person attempts to view the login screen,
  the app MUST redirect them into the signed-in area.
- **FR-005**: A session MUST be considered valid only when a credential exists and has not
  passed its expiry; an absent credential or a past-expiry credential MUST be treated as no
  session.
- **FR-006**: Within the signed-in area, the app MUST determine the person's role and route a
  parent to the Messages area and a consultant to the Inbox area.
- **FR-007**: Role determination MUST come from a single shared rule used identically by the
  landing gate and by deep-link routing, so the two never disagree.
- **FR-008**: When the role cannot yet be determined, the app MUST default to the parent
  landing area.
- **FR-009**: The parent area MUST expose a tabbed set of destinations including Messages,
  Notifications, and Account; the consultant area MUST expose Inbox, Notifications, and Account.
- **FR-010**: The call destination MUST be presented as a fullscreen overlay above the current
  area and MUST disable the platform back/dismiss gesture.
- **FR-011**: The call destination MUST be reachable from any signed-in area and from a fresh
  app start triggered by a push, layered over the resolved landing area.
- **FR-012**: The chat destination MUST accept a conversation identifier and an optional
  node-type hint; the report destination MUST accept a conversation identifier; the call
  destination MUST accept a call identifier and an optional role hint.
- **FR-013**: Destination parameters that drive behaviour MUST be validated; a missing or
  malformed identifier MUST resolve to a not-found fallback rather than a broken screen.
- **FR-014**: The app MUST provide a not-found fallback for unmatched paths that offers a way
  back to the app home.
- **FR-015**: When the session becomes invalid at any point (including sign-out or expiry),
  the app MUST return the person to the login screen at the next gate evaluation.
- **FR-016**: Imperative navigation triggered by background subsystems MUST target the same
  destinations as the declared routes, with no separate stored navigation reference.

### Key Entities *(include if feature involves data)*

- **Session**: Represents the person's signed-in state — whether a credential is present and
  when it expires. Drives the signed-out vs signed-in partition. Persisted across restarts.
- **Role**: A derived classification of the signed-in person as either parent or consultant.
  Determines the landing area; derived from the person's profile against a configured set of
  consultant identifiers.
- **Route Parameters**: The typed identifiers carried into parameterized destinations —
  conversation identifier (chat, report), call identifier and optional role (call), optional
  node-type hint (chat).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of launches, the first interactive screen shown matches the person's
  session and role (unauthenticated → login, parent → Messages, consultant → Inbox), with no
  visible flash of the wrong area.
- **SC-002**: The login screen is never reachable while a valid session exists, and no
  signed-in destination is reachable while the session is invalid (verified across the gate
  scenarios).
- **SC-003**: The call destination always appears fullscreen over the prior screen and cannot
  be dismissed by the back/dismiss gesture, in 100% of attempts.
- **SC-004**: 100% of the three deep-link types (chat, report, call) open their intended
  destination carrying the correct identifier; malformed links resolve to the not-found
  fallback rather than crashing.
- **SC-005**: From a cold launch, the landing area is presented within the time it takes to
  restore the stored session, with the launch indicator visible until that point and no
  intermediate blank screen.

## Assumptions

- A persisted session (credential + expiry) from the prior session/storage feature is the
  single source of truth for authentication; this feature consumes it and does not define how
  it is created.
- The signed-in person's profile (with an identifier) is available from server state shortly
  after start; role is derived from it against a configured list of consultant identifiers
  carried in validated configuration.
- The legacy behaviour of treating a fixed, configuration-supplied set of identifiers as
  consultants (and everyone else as a parent) is preserved.
- The actual screen contents (login form, message lists, chat, report, call UI, notifications,
  account) are delivered by their own feature specs; this feature provides only routed
  placeholders and the routing/guard behaviour.
- Targets are native iOS and Android only; there is no web target.
- Push/deep-link sources and the call subsystem are owned by separate feature specs; this
  feature only guarantees the destinations and their parameter contracts exist.
