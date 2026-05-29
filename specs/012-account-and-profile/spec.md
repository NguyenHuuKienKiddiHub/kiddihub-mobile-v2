# Feature Specification: Account and Profile

**Feature Branch**: `012-account-and-profile`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Account screen — view profile, change language, logout."

## User Scenarios & Testing *(mandatory)*

The Account screen is the signed-in user's personal home for self-service: it shows who they
are (name, photo, and their role), lets them set the app's display language, and lets them sign
out cleanly. It is reached from the bottom tab bar and is available to both parents and school
consultants, with the role label and any role-specific options reflecting who is signed in.

### User Story 1 - View profile and sign out (Priority: P1)

A signed-in user opens the Account screen, sees their own profile (display name, profile photo,
and role label), and can sign out. Signing out fully ends the session and returns them to the
sign-in screen, leaving no trace of the previous account so a different person can sign in safely
on the same device.

**Why this priority**: Sign-out is a security and account-switching necessity, and the profile
header is the minimal identity confirmation that the user is in the right account. Without these,
a shared device leaks one user's data into the next session. This is the smallest slice that
delivers real value on its own.

**Independent Test**: Sign in, open Account, confirm the header shows the signed-in user's name,
photo, and role label, tap Sign out, and confirm the app returns to the sign-in screen and that
relaunching the app does NOT restore the previous session and shows no prior user's data.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they open the Account screen, **Then** their display name,
   profile photo, and role label are shown.
2. **Given** the profile has no photo, **When** the Account screen is shown, **Then** a default
   placeholder photo is displayed instead of a broken image.
3. **Given** the profile has no full name, **When** the Account screen is shown, **Then** the
   username (or another available identifier) is shown as the display name.
4. **Given** a signed-in user on the Account screen, **When** they tap Sign out, **Then** the
   session ends, real-time messaging is disconnected, push delivery for this device is
   deregistered, all cached personal data is purged, and the user is taken to the sign-in screen.
5. **Given** a user has just signed out, **When** the app is relaunched, **Then** the sign-in
   screen is shown (the session is not restored) and no previous user's conversations, messages,
   notifications, or profile are visible.

---

### User Story 2 - Switch display language (Priority: P2)

A user changes the app's language between Vietnamese and English from the Account screen. The
change applies immediately across the app and persists, so the next time the app is opened it is
still in the chosen language.

**Why this priority**: Language choice is a high-value personalization for this bilingual audience,
but it is not required for the core account/sign-out flow, so it ranks below P1. It is fully
usable on its own once the screen exists.

**Independent Test**: Open Account, change the language to the other supported option, confirm
on-screen text updates immediately without a restart, force-quit and relaunch the app, and confirm
the chosen language is still in effect.

**Acceptance Scenarios**:

1. **Given** the app is in Vietnamese, **When** the user selects English, **Then** visible UI text
   switches to English immediately without restarting the app.
2. **Given** the user has chosen a language, **When** they close and reopen the app, **Then** the
   previously chosen language is still applied.
3. **Given** the language selector is open, **When** the current language is shown, **Then** it is
   visibly marked as selected.

---

### User Story 3 - Role-appropriate account view (Priority: P3)

The Account screen reflects the signed-in user's role: a consultant sees the consultant label and
any consultant-specific account context, while a parent sees the parent label and parent context.
The screen is reachable from each role's own navigation.

**Why this priority**: Showing the correct role label avoids confusion and is the foundation for
any future role-specific account options, but the profile, sign-out, and language flows work
regardless of role, so this is the lowest priority of the three.

**Independent Test**: Sign in as a parent and confirm the Account screen shows the parent label;
sign in as a consultant and confirm the same screen shows the consultant label, with each reached
from that role's navigation.

**Acceptance Scenarios**:

1. **Given** a signed-in parent, **When** they open Account, **Then** the role label shown is the
   parent label.
2. **Given** a signed-in consultant, **When** they open Account, **Then** the role label shown is
   the consultant label.
3. **Given** the user's role cannot yet be determined (profile still loading), **When** the screen
   renders, **Then** it shows a safe default rather than an incorrect role label.

### Edge Cases

- What happens when the profile request is still loading? The screen shows a loading state for the
  header rather than empty or broken fields.
- What happens when the profile request fails (e.g., offline)? The user can still sign out; the
  header degrades gracefully (placeholder photo, available identifier as name) without blocking
  sign-out.
- What happens if a step of sign-out fails (e.g., deregistering push on the server times out or the
  device is offline)? Sign-out still completes locally — the session is ended and the user reaches
  the sign-in screen; a partial server-side failure does not strand the user in a signed-in state.
- What happens if the user taps Sign out repeatedly? Sign-out runs once; repeated taps do not cause
  errors or duplicate navigation.
- What happens when the user changes language while offline? The change applies and persists
  locally and does not require a network call.
- What happens when only one language is available for selection? The selector still shows the
  current language as selected and selecting it is a no-op.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST display the signed-in user's profile on the Account screen, including
  display name, profile photo, and role label, sourced from the user profile data.
- **FR-002**: System MUST fall back to a default placeholder photo when the profile has no photo,
  and to an available identifier (e.g., username) when the profile has no full name.
- **FR-003**: System MUST show a loading state for the profile header while the profile is being
  retrieved, and MUST NOT block sign-out if the profile fails to load.
- **FR-004**: Users MUST be able to switch the app's display language between the supported options
  (Vietnamese and English) from the Account screen.
- **FR-005**: System MUST apply a language change immediately to visible UI text without requiring
  an app restart.
- **FR-006**: System MUST persist the chosen language across app launches so it is reapplied on the
  next launch.
- **FR-007**: System MUST indicate which language is currently selected in the language selector.
- **FR-008**: Users MUST be able to sign out from the Account screen.
- **FR-009**: On sign-out, System MUST end the local session (clear the stored authentication
  token and authenticated flag) so the session is not restored on relaunch.
- **FR-010**: On sign-out, System MUST disconnect the real-time messaging connection.
- **FR-011**: On sign-out, System MUST deregister this device's push notification registration
  (so the device no longer receives this user's push notifications).
- **FR-012**: On sign-out, System MUST purge all cached personal/server data (profile,
  conversations, messages, notifications) so no previous user's data is visible to the next session.
- **FR-013**: On sign-out, after teardown, System MUST navigate the user to the sign-in screen and
  remove the signed-in screens from the back stack so they cannot be returned to.
- **FR-014**: System MUST complete sign-out (end session and reach the sign-in screen) even if a
  server-side teardown step (push deregistration) fails or the device is offline.
- **FR-015**: System MUST determine the role label from the signed-in user's identity and show the
  label matching that role (parent or consultant).
- **FR-016**: System MUST be reachable from both the parent and consultant navigation, presenting
  the same capabilities with role-appropriate labelling.

### Key Entities *(include if feature involves data)*

- **User Profile**: The signed-in account's identity used on the screen — id, username, display
  name, profile photo, and (when present) associated schools. The id is used to derive the role.
- **Language Preference**: The user's chosen display language (Vietnamese or English); a persisted
  client preference, not server data.
- **Session**: The signed-in state — the authentication token/flag, the real-time connection, this
  device's push registration, and the cached personal data — all of which sign-out must tear down.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The profile header (name, photo, role label) is visible within 2 seconds of opening
  the Account screen on a normal connection.
- **SC-002**: After sign-out, 0% of the previous user's personal data (profile, conversations,
  messages, notifications) is visible in the app, and relaunching does not restore the session
  (verified across 100% of sign-out attempts).
- **SC-003**: Sign-out reaches the sign-in screen in 100% of attempts, including when the device is
  offline or server-side push deregistration fails.
- **SC-004**: A language change is reflected in visible UI text within 1 second and with no app
  restart, and the chosen language is still applied after a force-quit and relaunch in 100% of
  cases.
- **SC-005**: The role label shown matches the signed-in user's actual role in 100% of sessions
  once the profile has loaded.

## Assumptions

- Authentication, role detection, and the user-profile data source already exist and are reused
  (the screen reads the same profile and role used elsewhere in the app).
- Role is derived from the signed-in user's id (the consultant list), consistent with the rest of
  the app; there is no separate server role flag at this time.
- The supported languages are Vietnamese and English; Vietnamese is the default. English may be
  enabled for selection as part of this feature even though the legacy selector listed only
  Vietnamese.
- The real-time messaging connection, push registration/deregistration, and the personal-data cache
  are owned by separate, already-specified subsystems that this feature orchestrates on sign-out
  (real-time connection and push deregistration are provided by their respective features).
- A default placeholder profile photo is available for users without a photo.
- The Account screen is profile/preference/sign-out only; editing profile fields is out of scope.
