# Feature Specification: Authentication and Role Detection

**Feature Branch**: `005-authentication-and-role-detection`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Login (phone/password) with form validation + consultant/parent role detection."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and land on the right home (Priority: P1)

A parent or school consultant opens the app, enters their phone number and password,
and taps the sign-in button. On success the app remembers them as signed in and takes
them straight to the home experience that matches their role: consultants see the
consultant inbox, parents see their messages list.

**Why this priority**: This is the entry gate to the entire product. Without it no other
feature (chat, calls, notifications) is reachable. It is the smallest slice that delivers
end-to-end value.

**Independent Test**: Enter a valid parent account's phone and password, submit, and
confirm the app shows the parent home; repeat with a known consultant account and confirm
the consultant home appears. Fully testable on its own with no other feature present.

**Acceptance Scenarios**:

1. **Given** a signed-out user on the login screen, **When** they enter a valid Vietnamese
   phone number and the correct password and submit, **Then** the app records them as
   signed in and navigates to the home for their role.
2. **Given** valid credentials for an account whose profile id is on the consultant list,
   **When** sign-in succeeds, **Then** the user lands on the consultant home (inbox).
3. **Given** valid credentials for an account whose profile id is NOT on the consultant
   list, **When** sign-in succeeds, **Then** the user lands on the parent home (messages).
4. **Given** a successful sign-in, **When** the session is established, **Then** the system
   initiates registration of this device for push/call notifications without blocking the
   navigation to home.

---

### User Story 2 - Clear feedback for bad input and failed sign-in (Priority: P2)

When a user mistypes their phone number, leaves the password blank, or enters wrong
credentials, the app tells them exactly what is wrong inline near the relevant field or in
a clear message, and shows a busy indicator while the request is in flight so they do not
submit twice.

**Why this priority**: Reduces sign-in failures and support load, but the core sign-in
(P1) can ship and be demoed without it.

**Independent Test**: Submit with an invalid phone, an empty password, and a valid-format
but wrong credential set; confirm each produces a distinct, understandable message and that
a loading state is visible during the network call.

**Acceptance Scenarios**:

1. **Given** the login screen, **When** the user submits a phone number that is not a valid
   Vietnamese number, **Then** an inline validation error appears and no request is sent.
2. **Given** the login screen, **When** the user submits with an empty password, **Then** an
   inline "password required" error appears and no request is sent.
3. **Given** valid-format credentials that the server rejects, **When** the request returns a
   failure, **Then** a single clear "account incorrect or locked / try again" message is shown
   and the user can retry.
4. **Given** a submitted sign-in, **When** the request is in flight, **Then** the submit
   control shows a loading state and cannot be triggered again until it resolves.
5. **Given** the login screen, **When** the user toggles the language between Vietnamese and
   English, **Then** all labels, placeholders, and error messages immediately reflect the
   chosen language.

---

### User Story 3 - Session persists and can be ended (Priority: P3)

A signed-in user closes and reopens the app and finds they are still signed in (as long as
their session has not expired) and skip the login screen. A user who chooses to sign out is
returned to the login screen with their session fully cleared.

**Why this priority**: A quality-of-life and security expectation that builds on P1; the
app is usable for a single session without it.

**Independent Test**: Sign in, fully close and relaunch the app, and confirm the user is
taken to their role home without re-entering credentials; then sign out and confirm the
login screen returns and a subsequent relaunch requires signing in again.

**Acceptance Scenarios**:

1. **Given** a previously signed-in user with a non-expired session, **When** the app is
   relaunched, **Then** the login screen is skipped and the user lands on their role home.
2. **Given** a previously signed-in user whose session has expired, **When** the app is
   relaunched, **Then** the user is shown the login screen.
3. **Given** a signed-in user, **When** they sign out, **Then** the stored session is cleared
   and the login screen is shown.
4. **Given** an already signed-in user, **When** they somehow reach the login screen, **Then**
   they are immediately redirected to their role home.

---

### Edge Cases

- Phone entered with `+84` country prefix versus a leading `0` — both valid Vietnamese forms
  MUST be accepted.
- Phone with non-digit characters, too few, or too many digits — rejected with an inline error.
- The network is unavailable or the request times out — the user sees a clear retry message,
  not a crash or a silent hang.
- Sign-in succeeds but the user profile cannot be loaded — the user is still signed in and
  routed to a safe default (parent) home rather than being stuck.
- The signed-in account's profile id is later added to or removed from the consultant list —
  the role used for routing reflects the current list on next profile load.
- The app is relaunched while offline with a stored, non-expired session — the user is treated
  as signed in (role may default to parent until the profile can be fetched).
- Rapid double-tap on submit — only one sign-in request is issued.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present a sign-in screen accepting a phone number and a password.
- **FR-002**: System MUST validate that the phone number is a valid Vietnamese mobile number
  (leading `0` or `+84` prefix) before sending a request, and show an inline error otherwise.
- **FR-003**: System MUST require a non-empty password and show an inline error when it is missing.
- **FR-004**: System MUST NOT send a sign-in request while any input fails validation.
- **FR-005**: System MUST authenticate the supplied credentials against the account service and,
  on success, obtain a session token with its type and expiry window.
- **FR-006**: System MUST persist the established session (token, type, expiry) so it survives an
  app relaunch.
- **FR-007**: System MUST determine whether the signed-in user is a consultant or a parent by
  comparing their profile id against a configured list of consultant ids.
- **FR-008**: System MUST route the user to the consultant home when they are a consultant and to
  the parent home otherwise, immediately after sign-in.
- **FR-009**: System MUST show a loading state on the submit control during the sign-in request and
  prevent duplicate submissions.
- **FR-010**: System MUST show a single, clear, human-readable message when sign-in fails (invalid
  credentials, locked account, or network/server error) and allow the user to retry.
- **FR-011**: System MUST let the user toggle the interface language (Vietnamese / English) on the
  sign-in screen, and all sign-in text MUST reflect the selected language.
- **FR-012**: On successful sign-in, System MUST trigger registration of this device for push/call
  notifications, and this MUST NOT block or delay navigation to the home screen. (Detailed
  registration behavior is owned by spec 011.)
- **FR-013**: On relaunch, System MUST restore a stored session only if it has not expired; an
  expired or absent session MUST result in the sign-in screen.
- **FR-014**: System MUST provide a sign-out action that clears the stored session and returns the
  user to the sign-in screen.
- **FR-015**: A user with a valid session who reaches the sign-in screen MUST be redirected to their
  role home.
- **FR-016**: If sign-in succeeds but the user profile cannot be retrieved, System MUST keep the user
  signed in and route to the parent home as a safe default.

### Key Entities *(include if feature involves data)*

- **Credentials**: The user-supplied phone number and password used for one sign-in attempt; never
  persisted after the attempt.
- **Session**: The authenticated state of a device — the access token, its type, and the moment it
  expires. Persisted across relaunches; cleared on sign-out or expiry.
- **User Profile**: The signed-in account's identity, most importantly its id, used to derive role.
  Server-owned; fetched after sign-in.
- **Role**: A derived attribute (consultant or parent) computed from the profile id and the configured
  consultant id list; drives which home is shown.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user with correct credentials can complete sign-in and reach their role home in
  under 5 seconds on a normal connection.
- **SC-002**: 100% of sign-in attempts with an invalid phone format or empty password are blocked
  client-side with an inline error and produce zero network requests.
- **SC-003**: Consultant accounts reach the consultant home and parent accounts reach the parent home
  in 100% of successful sign-ins (correct role routing).
- **SC-004**: After a successful sign-in, a relaunch with a non-expired session skips the login screen
  in 100% of cases; a relaunch after sign-out or expiry shows the login screen in 100% of cases.
- **SC-005**: Every distinct failure (bad input, wrong credentials, network error) yields a distinct,
  understandable message in the user's selected language, with no unhandled crashes.
- **SC-006**: A rapid double submit results in exactly one authentication request.

## Assumptions

- The account/auth service exposes a sign-in endpoint that accepts a phone + password and returns a
  bearer-style token with an expiry, and a profile endpoint for the signed-in user. (Existing services
  reused from the legacy app.)
- Sign-in is by phone number for the mobile app; email-based sign-in (present in the legacy code) is
  out of scope for this feature.
- The list of consultant ids is supplied via configuration available to the app at runtime.
- Role is derived purely from profile id membership in the consultant list; there is no server-provided
  role flag yet.
- Self-service account creation, password reset, and the in-app support deep link are out of scope here
  (support contact may be carried over but is not specified by this feature).
- Push/call notification registration mechanics are specified separately (spec 011); this feature only
  guarantees the trigger fires on successful sign-in.
- Users are on iOS or Android only (no web).
