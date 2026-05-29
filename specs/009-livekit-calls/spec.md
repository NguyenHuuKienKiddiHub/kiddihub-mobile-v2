# Feature Specification: LiveKit Calls

**Feature Branch**: `009-livekit-calls`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Place / accept / end audio (video-ready) calls with a fullscreen call screen, from chat."

## User Scenarios & Testing *(mandatory)*

A parent or school consultant talks to the other party over a real-time voice call started
from inside their conversation. The caller taps a call action in the chat, the app opens a
dedicated call screen and connects them to a shared room; both sides can mute their
microphone and hang up. Ending the call cleans everything up and returns the user to where
they were. The call screen is a focused, fullscreen experience that the user cannot leave by
accident. Although today's calls are audio only, the experience is designed so a video call
could be added later without reworking the flow.

### User Story 1 - Place and run an audio call from chat (Priority: P1)

A user opens a conversation and starts a call to the other participant. The app shows a
"connecting" state, then "connected" once both parties are in the room, and the user can mute
their microphone and end the call at any time. Ending the call tears down the session, releases
the audio device, and notifies the other party.

**Why this priority**: This is the core value of the feature — without the ability to start,
conduct, mute, and cleanly end a call, nothing else matters. It is the minimum that delivers a
usable calling product.

**Independent Test**: From an existing conversation, start a call to a reachable party; verify
the screen transitions connecting → connected, the microphone can be toggled, and hanging up
ends the session, releases the microphone/speaker, and returns the user to the prior screen with
no lingering call state.

**Acceptance Scenarios**:

1. **Given** a user is in a conversation with another participant, **When** they start a call,
   **Then** a fullscreen call screen opens showing a "connecting/ringing" state for that party.
2. **Given** a placed call where the other party has joined the room, **When** the connection is
   established, **Then** the screen shows a "connected" state.
3. **Given** an active call, **When** the user toggles the microphone control, **Then** their
   microphone is muted/unmuted and the control reflects the current state.
4. **Given** an active or connecting call, **When** the user taps end/hang up, **Then** the call
   is ended for both parties, the audio device is released, the call state is reset to idle, and
   the user returns to the screen they came from.
5. **Given** a placed call where the other party never joins, **When** a reasonable ringing
   period elapses, **Then** the user is informed the party did not answer and the call ends and
   cleans up.

---

### User Story 2 - Focused, non-dismissable call screen (Priority: P2)

While a call is connecting or in progress, the call screen occupies the full screen and cannot
be dismissed by a back-swipe or stray gesture; the only way out is to end the call (or the call
ending on its own).

**Why this priority**: Prevents accidental drops mid-conversation and keeps the call controls
always reachable, but the call itself (US1) is usable without this polish, so it is secondary.

**Independent Test**: During an active call, attempt to dismiss the screen with the platform's
edge-swipe/back gesture; verify the screen stays in front and the call continues until the user
explicitly ends it.

**Acceptance Scenarios**:

1. **Given** an active call, **When** the user performs a dismiss/back gesture, **Then** the call
   screen remains presented and the call is not interrupted.
2. **Given** an active call, **When** the screen is shown, **Then** it covers the full screen
   (no underlying screen, list, or tab bar is visible or interactive).
3. **Given** a call that ends (locally or remotely), **When** teardown completes, **Then** the
   fullscreen screen is dismissed automatically and the user returns to their prior context.

---

### User Story 3 - Accept and join an incoming call (Priority: P3)

A user who is the target of a call can accept it and be placed into the same room as the caller,
joining the live audio session with the same in-call controls (mute, hang up).

**Why this priority**: Completes the two-sided flow, but the caller-side experience (US1) is an
independently demonstrable slice; full incoming-call delivery (ringing UI, background/killed
push) is owned by a separate spec, so acceptance here covers only joining once a call is known.

**Independent Test**: With a known incoming call registered for the user, accept it; verify the
user obtains permission to join, the call screen opens, the session connects to the same room as
the caller, and both parties hear each other.

**Acceptance Scenarios**:

1. **Given** an incoming call is registered for the user, **When** they accept it, **Then** the
   call screen opens and connects to the same room as the caller.
2. **Given** an accepted call, **When** both parties are in the room, **Then** each side shows a
   "connected" state and has working mute and hang-up controls.
3. **Given** an incoming call, **When** the user declines/rejects it, **Then** they do not join,
   the other party is notified, and no call screen is opened.

---

### Edge Cases

- **Credential expiry mid-call**: If the join credential expires during an active call, the
  session must transparently refresh it and reconnect without the user re-initiating the call.
- **Double end**: If the user hangs up and the underlying session also reports a disconnect, the
  call must be ended exactly once (no duplicate end attempts, no error surfaced to the user).
- **End API failure**: If notifying the server that the call ended fails (e.g. the server already
  closed it), local cleanup (release audio, reset state, dismiss screen) MUST still complete.
- **Permission denied**: If microphone permission is not granted, the user is informed and the
  call cannot proceed.
- **No answer**: If the called party does not join within a reasonable ringing window, the call
  ends and the caller is told the party did not answer.
- **Network loss**: If connectivity drops, the user sees a non-connected/connecting state; if the
  session cannot recover, the call ends and cleans up.
- **Credential fetch failure when opening the screen**: If the join credential cannot be obtained,
  the user sees an error and a way to close the screen rather than a stuck "preparing" state.
- **Started from a non-UI context**: A call may be initiated from a background/push context where
  no screen is mounted yet; the flow must still register state and open the call screen once the
  app is foreground.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to start a call to the other participant from within a
  conversation.
- **FR-002**: The system MUST model a single active call as a state machine with the states:
  idle, outgoing, incoming, connecting, connected, and ended.
- **FR-003**: Starting a call MUST register an active call (id, room, the other party, caller
  role) and open the fullscreen call screen for the caller.
- **FR-004**: The system MUST obtain a time-limited join credential for the call's room before
  connecting, and MUST connect the user to that room using the credential.
- **FR-005**: The system MUST cache the join credential and reuse it while it is still valid,
  refreshing it only when it is within a configurable buffer of its expiry.
- **FR-006**: The system MUST transition to "connected" when the other party is present in the
  room, and reflect connecting vs connected vs ended states to the user.
- **FR-007**: Users MUST be able to mute and unmute their own microphone during a call, with the
  control reflecting the current microphone state.
- **FR-008**: Users MUST be able to end/hang up the call at any time during connecting or
  connected states.
- **FR-009**: Ending a call MUST notify the server that the call ended, release the audio device,
  clear the cached credential, and reset the call state to idle.
- **FR-010**: Local cleanup on end MUST complete even if the server end-notification fails.
- **FR-011**: The system MUST guarantee a call is ended at most once even when both an explicit
  hang-up and a session-level disconnect occur.
- **FR-012**: The call screen MUST be presented fullscreen and MUST NOT be dismissable by
  back/edge-swipe gestures; it dismisses only when the call ends.
- **FR-013**: When a call ends (locally or remotely), the system MUST dismiss the call screen and
  return the user to their prior context.
- **FR-014**: The system MUST configure the audio session for voice calls before connecting,
  defaulting output to the loudspeaker on iOS and using a communication-grade audio mode on
  Android, and MUST allow the user to switch between loudspeaker and earpiece.
- **FR-015**: A user who is the target of a registered incoming call MUST be able to accept it,
  obtain their own join credential, and join the same room as the caller.
- **FR-016**: A user MUST be able to reject an incoming call, which notifies the other party and
  does not open the call screen.
- **FR-017**: If the called party does not join within a configurable ringing window, the call
  MUST end and the caller MUST be informed the party did not answer.
- **FR-018**: If the join credential expires mid-call, the system MUST refresh it and reconnect
  without requiring the user to restart the call.
- **FR-019**: The system MUST request and honor microphone permission before a call can proceed,
  and inform the user if it is denied.
- **FR-020**: The design MUST keep the flow video-capable for the future without changing the
  start/accept/end lifecycle (audio is the only media published today).

### Key Entities *(include if feature involves data)*

- **Call**: A single voice session between two parties. Attributes: call id, room name, status
  (idle/outgoing/incoming/connecting/connected/ended), the local user's role (caller or callee),
  the other party, and any error message. Only one active call exists at a time.
- **Call Party (Peer/Actor)**: A participant in the call. Attributes: a typed identity (e.g.
  parent / consultant / school plus id), display name, and optional avatar.
- **Join Credential**: A short-lived token authorizing the user to join a specific room, with the
  room's connection endpoint and an expiry time; cached and refreshed before expiry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A caller reaches the "connecting/ringing" call screen within 2 seconds of tapping
  the call action in chat.
- **SC-002**: When both parties are present, the call reaches the "connected" state and two-way
  audio is audible within 5 seconds of acceptance.
- **SC-003**: Ending a call releases the microphone and audio output and returns the user to the
  prior screen within 2 seconds in 99% of attempts.
- **SC-004**: A call is ended exactly once — there are zero duplicate end attempts and zero
  user-visible errors when hang-up and session disconnect coincide.
- **SC-005**: After any call ends, the active call state returns to idle with no residual call
  data in 100% of cases (verified across normal end, no-answer, error, and remote-end paths).
- **SC-006**: During an active call, dismiss/back gestures fail to leave the screen in 100% of
  attempts; the only exit is ending the call.
- **SC-007**: A join credential within the refresh buffer of expiry is refreshed before use, so
  zero calls fail to connect due to a stale credential.

## Assumptions

- A real-time media room service mints short-lived per-user join credentials and a server signals
  call start/accept/reject/end; the mobile app is a client of both (the existing call/notification
  backend is reused).
- Each user has a derivable typed identity (parent / consultant / school + id) and a display name
  available at call time.
- Calls are one-to-one (exactly two parties); group calls are out of scope.
- Calls are audio-only for this release; video is a planned extension and must not require
  reworking the start/accept/end lifecycle.
- Full incoming-call delivery in background/killed states (push/VoIP, ringing UI, CallKit/Notifee)
  is owned by a separate spec; this spec assumes an incoming call can be registered and accepted
  while the app is reachable.
- Users have a stable enough network for real-time audio; transient drops are handled by
  reconnect, sustained loss ends the call.
- The app runs on native iOS and Android only (no web).
