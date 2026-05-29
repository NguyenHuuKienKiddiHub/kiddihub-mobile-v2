# Feature Specification: State & Storage Foundation

**Feature Branch**: `003-state-and-storage-foundation`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "The Zustand store set + persisted storage + React Query client + axios clients — the data backbone, no feature logic."

## User Scenarios & Testing *(mandatory)*

This feature is the data backbone that every later feature builds on. It defines
how session, preferences, server data, and network requests are held and shared —
but contains no screen or feature behavior itself. The user-facing value is
expressed through three cross-cutting journeys that any later screen inherits.

### User Story 1 - My session and preferences survive an app restart (Priority: P1)

A signed-in user closes the app (or it is killed by the OS) and re-opens it later.
They are still signed in, the app is still in the language they chose, and any
school/inbox filters they had selected are still applied — without re-logging in or
re-configuring anything. If their session has actually expired in the meantime, the
app treats them as signed out instead of letting them act with a dead token.

**Why this priority**: Without durable session and preferences there is no usable
app — every later feature (chat, calls, notifications) assumes "who am I and am I
still allowed in" can be answered instantly on launch, including in headless
background launches triggered by a push/VoIP wake-up.

**Independent Test**: Sign in, choose a language, set a filter, then fully terminate
and relaunch the app: confirm the session, language, and filter are all restored and
that a session past its expiry time is reported as invalid.

**Acceptance Scenarios**:

1. **Given** a user who signed in successfully, **When** the app is fully terminated and relaunched, **Then** the app reports the session as still valid and the user is not asked to sign in again.
2. **Given** a stored session whose expiry timestamp is in the past, **When** the app relaunches and checks session validity, **Then** the session is reported invalid and the user is treated as signed out.
3. **Given** a user who switched the app language to English, **When** the app relaunches, **Then** the interface is in English.
4. **Given** a user who selected school/inbox filters, **When** the app relaunches, **Then** the same filter selections are still active.
5. **Given** a freshly installed app with no stored session, **When** it launches, **Then** the session is reported invalid and no stale preferences are assumed.

### User Story 2 - Server data is fetched once, reused, and authorized (Priority: P2)

When a user navigates between screens that need the same server data (e.g. their
conversation list), the data already loaded a moment ago is reused instead of being
re-fetched from scratch every time, so screens render instantly and the backend is
not hammered. Every request the app makes on the user's behalf carries their
identity so the server returns their data, and requests are not rejected by the
network edge as if they came from a bot.

**Why this priority**: Fast, authorized, de-duplicated data access is what makes the
app feel responsive and is a prerequisite for the chat and notification features —
but it depends on a valid session existing first (Story 1).

**Independent Test**: With a valid session, trigger the same data read from two
screens within a few minutes and confirm the second read is served from cache (no
second network round-trip), and confirm an outgoing request carries the user's
authorization and is accepted (not blocked) by the network edge.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** any request is sent to the main backend, **Then** it carries the user's session authorization.
2. **Given** the same server data is requested twice within the freshness window, **When** the second request occurs, **Then** the cached result is reused and no redundant network call is made.
3. **Given** a request to the backend, **When** it is sent, **Then** it presents an application identity that the network edge accepts rather than rejecting it as an automated client.
4. **Given** the backend rejects a request as unauthorized, **When** that response is received, **Then** the app immediately treats the user as signed out.
5. **Given** the app was offline and is relaunched, **When** previously cached server data exists, **Then** it MAY be shown immediately while fresh data is re-fetched in the background.

### User Story 3 - Signing out leaves no trace of the previous user (Priority: P3)

A user signs out (or is signed out because their session expired). Afterwards, no
data belonging to that user — conversations, messages, notifications, profile —
remains visible or accessible, so that if a different user signs in on the same
device they never see the previous person's data.

**Why this priority**: Prevents cross-user data leakage, a privacy and trust
requirement. It depends on both a session model (Story 1) and a server cache
(Story 2) already existing.

**Independent Test**: Sign in as user A, load some server data, sign out, then sign
in as user B and confirm none of user A's cached data is visible and that no stored
copy of it remains.

**Acceptance Scenarios**:

1. **Given** a signed-in user with cached server data, **When** they sign out, **Then** all cached server data is purged from memory and from durable storage.
2. **Given** a user whose session expired and who is therefore signed out, **When** the sign-out is processed, **Then** the same purge occurs as for a manual sign-out.
3. **Given** user A signed out, **When** user B signs in on the same device, **Then** user B sees none of user A's conversations, messages, or notifications.

### Edge Cases

- What happens when stored session data is corrupt or partially written? The app MUST treat it as no session rather than crashing.
- What happens when the session expiry timestamp is missing but a token exists? The app MUST decide validity from the available data and fail safe toward "invalid" when expiry cannot be confirmed.
- What happens to durable storage reads/writes that fail (full disk, denied access)? The app MUST not crash; an unreadable preference falls back to its default.
- What happens if the app is launched headless by a background push/VoIP event with no UI mounted? Session, identity, and stored preferences MUST still be readable without a component tree.
- What happens to in-flight requests at the moment of sign-out? They MUST not be able to repopulate the cache for the signed-out user.
- What happens when the device clock is wrong? Session expiry is evaluated against device time; this is an accepted limitation (see Assumptions).
- What is intentionally NOT held here: server lists and messages (those belong to the server-data layer, not durable client state), and any feature/screen logic.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST hold the user's session as a token, a token type, and an expiry timestamp, and MUST expose a single way to ask whether the current session is valid.
- **FR-002**: Session validity MUST be false when no token is present and MUST be false when the current time is at or past the expiry timestamp.
- **FR-003**: The session (token, token type, expiry) MUST persist across full app restarts, including headless background launches with no UI mounted.
- **FR-004**: The user's selected interface language MUST persist across restarts and MUST drive the language the interface is shown in.
- **FR-005**: The user's school/inbox filter selections MUST persist across restarts.
- **FR-006**: Server query results MUST be cached and reused for a defined freshness window of 5 minutes before being considered stale.
- **FR-007**: Cached server data MAY be persisted to durable storage so it can be shown immediately on a cold start while fresh data loads.
- **FR-008**: Every request to the main backend MUST attach the current session's authorization when a session exists.
- **FR-009**: Every request to the main backend MUST present an explicit application identity header so the network edge does not reject it as an automated/bot client.
- **FR-010**: When the backend responds that a request is unauthorized, the system MUST sign the user out.
- **FR-011**: The system MUST support a secondary backend (for realtime/notification/call signaling) that also attaches the session authorization.
- **FR-012**: On sign-out (manual or expiry-driven), the system MUST clear the session AND purge all cached server data from both memory and durable storage.
- **FR-013**: Client/session/UI state and server data MUST be held in separate, clearly distinct storage mechanisms; server lists and messages MUST NOT be held in the durable client-state stores.
- **FR-014**: Side-effectful background subsystems MUST be able to read and write session and UI state, and read stored preferences, without a React component tree.
- **FR-015**: All backend base addresses and configuration values MUST come from a single validated configuration source rather than being hard-coded at call sites.
- **FR-016**: A corrupt, missing, or unreadable stored value MUST degrade gracefully (treated as absent / default) and MUST NOT crash the app.

### Key Entities *(include if feature involves data)*

- **Session**: The authenticated user's credential context — a token, a token type (how the token is presented), and an expiry timestamp. Plus a derived "is this currently usable" answer. Durable across restarts.
- **Language Preference**: The chosen interface language. Durable.
- **Inbox/School Filter Selection**: The user's currently chosen filter criteria (e.g. category, study program, tuition range, children's age) used to scope lists. Durable.
- **Call State**: The current call's status, identifiers, the user's role, and the peer. Ephemeral (not durable). Driven by background call subsystems.
- **Chat UI State**: Ephemeral per-conversation UI such as which school/consultant is in focus, typing indicators, and unsent draft text. Not durable.
- **Notification Badge**: The derived unread count shown on a badge. Ephemeral. The underlying notification list is server data, held elsewhere.
- **Socket Connection State**: The observable realtime-connection status and which channels are joined. Ephemeral.
- **Server Cache Entry**: A cached server response (e.g. a conversation list or a message page) with a freshness lifetime. Held in the server-data layer, optionally persisted, and fully purged on sign-out.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a full app termination and relaunch, a previously valid session is restored and the user reaches an authenticated state with zero re-authentication steps.
- **SC-002**: 100% of sessions whose expiry timestamp is in the past are reported as invalid on the next launch.
- **SC-003**: Language and filter selections are identical before and after a restart in 100% of cases.
- **SC-004**: When the same server data is requested twice within the 5-minute freshness window, the second request produces zero additional network round-trips.
- **SC-005**: 100% of authenticated requests to the main backend carry session authorization and an explicit application identity, and are not rejected by the network edge as bot traffic.
- **SC-006**: After sign-out, 0 records of the previous user's server data remain in memory or durable storage, verified by inspecting both after sign-out.
- **SC-007**: Receiving an unauthorized response from the backend results in the user being signed out within the same response cycle, in 100% of cases.
- **SC-008**: Corrupt or missing stored values never cause a launch crash (0 crashes attributable to storage decode failures).

## Assumptions

- The legacy app already proved the session shape (token / token type / expiry) and the cross-user-leak problem; this feature carries those forward rather than redesigning them.
- The login flow that produces a session, and the screens that read this data, are specified separately; this feature only provides the storage and access mechanisms they depend on.
- Server lists and messages (the bulk of the old conversation state) are explicitly out of scope here and belong to the server-data layer features (cross-referenced as specs/006 and specs/007).
- Session expiry is evaluated against device local time; a grossly incorrect device clock can mis-evaluate validity, and that is an accepted limitation handled at the network-edge/backend level.
- The target is native iOS and Android only; no web storage concerns apply.
- Durable storage is a simple asynchronous key-value mechanism shared by session, preferences, and the optional server-cache persistence.
- The network edge rejects requests lacking an explicit application identity (observed Cloudflare bot-protection behavior); presenting one is sufficient to be accepted.
