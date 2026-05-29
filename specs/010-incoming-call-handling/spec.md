# Feature Specification: Incoming Call Handling

**Feature Branch**: `010-incoming-call-handling`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Cross-platform incoming-call UX: a callee is alerted to an inbound audio/video call whether the app is in the foreground, the background, or fully killed; answering connects to the call, declining ends it, and the caller cancelling dismisses the alert. Answering from a killed state must still connect once the app finishes launching."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Callee is alerted and can answer (Priority: P1)

A school consultant or parent receives an incoming call from the other party. The device alerts the
callee — with a ringing notification carrying the caller's name — regardless of whether the app is
open and on screen, running in the background, or completely closed. When the callee chooses to
answer, they are taken into the live call and connected to the caller.

**Why this priority**: This is the entire reason the feature exists. Without a reliable alert and a
working "answer" path across all three app states, calls cannot be received at all. It is also the
single highest-risk part of the migration because each app state uses a different platform alerting
mechanism.

**Independent Test**: From a second device/account, place a call to the test user while the test
user's app is (a) open and on screen, (b) backgrounded, and (c) force-quit. In each case confirm an
alert appears with the caller's name, and that tapping "answer" lands the test user in a connected
call with two-way audio.

**Acceptance Scenarios**:

1. **Given** the callee's app is open and on screen, **When** a call arrives, **Then** an in-app
   incoming-call prompt appears showing the caller's name with answer and decline choices.
2. **Given** the callee's app is in the background, **When** a call arrives, **Then** the device
   shows a system-level ringing call alert with the caller's name.
3. **Given** the callee's app is fully closed (killed), **When** a call arrives, **Then** the device
   still shows a system-level ringing call alert with the caller's name.
4. **Given** any of the above alerts is showing, **When** the callee answers, **Then** the callee is
   connected to the live call and can hear the caller.
5. **Given** the callee is brought into the call by answering, **When** connection completes, **Then**
   call audio routes normally to the device speaker/earpiece (it is not silently captured by the
   phone-dialer subsystem).

---

### User Story 2 - Declining and caller-cancel both clear the alert (Priority: P2)

The callee can reject an incoming call, and if the caller hangs up before the callee responds, the
alert disappears on its own. In both cases the call is cleanly torn down with no lingering ring,
notification, or stuck "connecting" screen.

**Why this priority**: Answering (P1) makes calls usable; tidy decline/cancel makes them trustworthy.
A ring that will not stop, or a phantom missed-call screen, is a serious usability and trust problem,
but it does not block the core "receive a call" capability.

**Independent Test**: Place a call and have the callee decline — confirm the alert clears on both
ends and the caller learns the call was rejected. Separately, place a call and have the caller cancel
before the callee acts — confirm the callee's alert disappears automatically.

**Acceptance Scenarios**:

1. **Given** an incoming-call alert is showing, **When** the callee declines, **Then** the alert
   disappears, the call is ended, and the caller is informed the call was rejected.
2. **Given** an incoming-call alert is showing, **When** the caller cancels before the callee
   responds, **Then** the callee's alert is automatically dismissed and no missed-call action is
   required.
3. **Given** the callee declined or the caller cancelled, **When** the dust settles, **Then** there
   is no residual ringing sound, no leftover notification, and no stuck call screen on the callee's
   device.

---

### User Story 3 - Answer from a killed app connects after launch (Priority: P3)

When the app is fully closed and the callee answers from the system call alert, the app launches and
the callee is automatically connected to the call without having to find and re-answer it.

**Why this priority**: It completes the killed-state experience (P1 guarantees the alert can be
*shown* while killed; this guarantees the *answer* survives the launch). It is lower priority only
because it is the rarest and most timing-sensitive path; the alert and the foreground/background
answer paths deliver value first.

**Independent Test**: Force-quit the app, place a call, answer from the system alert, and confirm the
app cold-starts straight into a connected call with two-way audio — with no extra taps.

**Acceptance Scenarios**:

1. **Given** the app is killed, **When** the callee answers from the system call alert, **Then** the
   app launches and connects to that call automatically once startup completes.
2. **Given** the callee answered before the app had loaded the user's identity, **When** the identity
   becomes available during launch, **Then** the queued answer is replayed and the call connects
   without further user action.
3. **Given** the callee answered a killed-state call, **When** the call connects, **Then** it is the
   same call that was answered (no mismatch between the answered alert and the connected call).

---

### Edge Cases

- A call alert arrives over both the real-time channel and the push channel at nearly the same time —
  the callee MUST see only one alert and answering once MUST connect once.
- A push-delivered call arrives while the app happens to be in the foreground — the callee MUST get
  the normal in-app prompt and MUST NOT get a duplicate system phone-style call screen left behind.
- The callee answers a killed-state call but the caller cancels during the launch window — the
  callee MUST NOT be dropped into a dead/empty call; the attempt resolves to an ended state.
- The callee taps the body of the system call notification (rather than the explicit answer/decline
  control) — this MUST open the app without silently answering the call.
- A call alert is delivered but never answered or declined — it MUST stop ringing and clear on its
  own after the call times out, rather than ringing indefinitely.
- The device has not yet completed login when a push-token registration becomes available — the
  token MUST be remembered and registered with the backend as soon as the user is identified.
- Two calls arrive in quick succession — the system MUST present them coherently (the platform's
  single-call constraint is respected) rather than stacking conflicting alerts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST alert the callee to an incoming call when the app is in the foreground, the
  background, or fully closed.
- **FR-002**: When the app is in the foreground, the system MUST present an in-app incoming-call
  prompt that displays the caller's name and offers answer and decline choices.
- **FR-003**: When the app is backgrounded or closed on iOS, the system MUST present the platform's
  native system call interface (ringing, lock-screen capable) via a push delivered out-of-band from
  the real-time channel.
- **FR-004**: When the app is backgrounded or closed on Android, the system MUST present a
  full-screen ringing call notification carrying the caller's name and explicit answer and decline
  controls.
- **FR-005**: Answering an incoming call (from any alert type or app state) MUST connect the callee
  to the same call that was alerted and establish two-way media.
- **FR-006**: Declining an incoming call MUST end the call and inform the caller that it was rejected.
- **FR-007**: If the caller cancels before the callee responds, the callee's alert MUST be dismissed
  automatically with no further action required.
- **FR-008**: If the callee answers while the app is killed, the system MUST automatically connect to
  that call after the app finishes launching, with no additional taps.
- **FR-009**: If the callee answers before the app has loaded the user's identity, the answer intent
  MUST be persisted and replayed once identity is available, so the connection still completes.
- **FR-010**: The system MUST de-duplicate near-simultaneous incoming-call signals from the real-time
  channel and the push channel so the callee sees at most one alert and one connection per call.
- **FR-011**: The system MUST register the device's call-push token with the backend so the backend
  can deliver out-of-band call pushes to this device; registration MUST be retried/deferred until the
  user is identified if the token becomes available before login.
- **FR-012**: On iOS the native system call interface MUST be used for backgrounded/closed calls; on
  Android the full-screen notification MUST be used instead of the system telephony subsystem, so
  call audio routes to the in-app media engine rather than being captured by the phone dialer.
- **FR-013**: When a call arrives via push while the app is in the foreground, the system MUST dismiss
  any transient native call interface and show only the single in-app prompt (no orphaned system call
  UI).
- **FR-014**: Tapping the body of a system call notification (as opposed to the explicit answer
  control) MUST open the app without auto-answering the call.
- **FR-015**: Call alerts MUST stop ringing and clear automatically when the call is no longer valid
  (timed out, cancelled, answered elsewhere, or ended).
- **FR-016**: The backend MUST be able to skip the out-of-band push when it knows the callee's app is
  actively in the foreground (because the in-app prompt will already alert the user); the client MUST
  report its foreground/background state so the backend can make this decision.

### Key Entities *(include if feature involves data)*

- **Incoming Call**: A single inbound call attempt. Key attributes: a unique call identifier, the
  media room identifier to join on answer, and the caller's display identity (name, optional avatar).
- **Caller (Peer)**: The party initiating the call, presented to the callee. Key attributes: display
  name, optional avatar, and an identifier used to attribute the connection.
- **Local Actor**: The identity of the logged-in callee used when accepting a call (a parent, a
  school, or a consultant). Required before an answer can be completed.
- **Pending Incoming Call**: A call alert that was raised while the app was not running, retained so
  that it can be reconciled when the app next launches.
- **Accept Intent**: A persisted record that the callee chose to answer a specific call before the app
  was ready to connect it; replayed on launch to auto-connect.
- **Call-Push Token**: A device-specific token registered with the backend so out-of-band call pushes
  can be addressed to this device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of test runs across all three app states (foreground, background, killed), an
  incoming call produces exactly one visible alert to the callee.
- **SC-002**: From the moment the callee answers, two-way audio is established within 5 seconds in at
  least 95% of attempts on a normal network.
- **SC-003**: For near-simultaneous real-time-plus-push delivery of the same call, zero duplicate
  alerts and zero duplicate connections occur across 20 consecutive test calls.
- **SC-004**: Answering a call from a fully killed app results in a connected call with no extra taps
  in at least 95% of attempts.
- **SC-005**: After a decline or a caller-cancel, the callee's device shows no residual ringing,
  notification, or call screen within 2 seconds, in 100% of test runs.
- **SC-006**: An unanswered call alert stops ringing and clears on its own within the call's timeout
  window in 100% of test runs (no indefinite ringing).
- **SC-007**: When the backend knows the callee is in the foreground, no out-of-band push is
  delivered for that callee, verified across 10 consecutive foreground calls.

## Assumptions

- The backend already implements the call lifecycle (start/accept/reject/end/cancel/timeout) over the
  existing real-time channel and the existing notification/call service, and emits the caller's
  display identity in its payloads.
- The backend can deliver an out-of-band call push to iOS and a data push to Android, and can choose
  to skip the push when it knows the callee is foreground-active.
- A unique call identifier is generated by the backend and is consistent across the real-time and
  push channels for the same call.
- The media engine (real-time audio/video) and the underlying call-connection service already exist
  and only need to be invoked on answer; this feature owns the alerting/answering bridge, not the
  in-call experience.
- iOS deliberately uses the native system call interface for backgrounded/closed calls, while Android
  deliberately uses a full-screen notification and NOT the system telephony subsystem, to keep call
  audio in the in-app media engine.
- The callee has granted the platform notification permissions required to show call alerts; if not,
  background/killed alerting may be limited by the operating system.
- Users have at most one active call at a time (the platform single-call constraint is acceptable).
