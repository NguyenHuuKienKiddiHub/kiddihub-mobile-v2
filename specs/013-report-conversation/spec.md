# Feature Specification: Report a Conversation

**Feature Branch**: `013-report-conversation`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Report a conversation with a reason + optional note."

## User Scenarios & Testing *(mandatory)*

A user is inside (or acting on) a conversation that they believe is invalid, abusive, spam, or
otherwise inappropriate — for example a care request from a non-existent phone number or an
advertising message. They open a report form for that specific conversation, choose a reason that
best describes the problem, optionally add a short note with more detail, and submit. They receive
a clear confirmation that the report was sent, and they return to where they came from. The report
is always tied to the exact conversation they were reporting.

### User Story 1 - Submit a report for a conversation (Priority: P1)

A user opens the report form for a specific conversation, picks one reason from a short list of
predefined reasons, optionally types a free-text note, and submits. On success they see a
confirmation message and are returned to the previous screen.

**Why this priority**: This is the entire purpose of the feature. Reporting a bad conversation is
the value being delivered; without an end-to-end "open form → pick reason → submit → confirmation"
flow there is nothing for the user to do. It is independently shippable as the MVP.

**Independent Test**: Open the report form for a known conversation, select a reason, leave the
note empty (then repeat with a note filled in), submit, and confirm a success message appears and
the form dismisses back to the prior screen — and that the report recorded references that exact
conversation.

**Acceptance Scenarios**:

1. **Given** the report form is open for a conversation, **When** the user selects a reason and
   submits without a note, **Then** the report is sent and a success confirmation is shown.
2. **Given** the report form is open for a conversation, **When** the user selects a reason, types
   a note, and submits, **Then** the report is sent with both the reason and the note and a success
   confirmation is shown.
3. **Given** a success confirmation is shown, **When** the user acknowledges it, **Then** they are
   returned to the screen they opened the report from.
4. **Given** any submission, **When** the report is sent, **Then** it is associated with the exact
   conversation the form was opened for.

---

### User Story 2 - Prevent invalid submissions (Priority: P2)

The form does not let the user submit until a reason has been chosen. If the user tries to submit
without selecting a reason, they are told a reason is required and no report is sent.

**Why this priority**: Reports without a reason are not actionable for the team reviewing them and
waste a network round-trip. Blocking empty submissions protects data quality, but the feature still
delivers value (P1) before this guard is added; it hardens the happy path rather than creating it.

**Independent Test**: Open the form, do not select a reason, attempt to submit, and confirm the
submit action is blocked with a visible "reason required" message and that nothing is sent. Then
select a reason and confirm submit becomes possible.

**Acceptance Scenarios**:

1. **Given** the report form is open with no reason selected, **When** the user attempts to submit,
   **Then** submission is blocked and a message indicates a reason is required.
2. **Given** no reason is selected, **When** the form is displayed, **Then** the submit control is
   visibly unavailable (disabled) until a reason is chosen.
3. **Given** a note longer than the allowed maximum is entered, **When** the user attempts to
   submit, **Then** submission is blocked with a message indicating the note is too long.

---

### User Story 3 - Clear feedback when a report fails (Priority: P3)

If sending the report fails (network problem, server error, or a missing conversation reference),
the user is shown an error message explaining the report was not sent and is given the ability to
try again without losing the reason and note they entered.

**Why this priority**: Failures will happen, but they are the exception. The core report flow (P1)
and the validation guard (P2) deliver value first; graceful error feedback improves trust and
recovery but is not required to demonstrate the feature.

**Independent Test**: Simulate a failed submission (e.g. with no connectivity or a forced server
error), confirm an error message is shown, confirm no success confirmation appears, and confirm the
previously entered reason and note are still present so the user can retry.

**Acceptance Scenarios**:

1. **Given** a reason is selected and the user submits, **When** sending fails, **Then** an error
   message is shown and no success confirmation appears.
2. **Given** a failed submission, **When** the error is dismissed, **Then** the selected reason and
   typed note are preserved so the user can retry.
3. **Given** a submission is in progress, **When** the user waits, **Then** the submit control shows
   a busy state and cannot be triggered again until the attempt resolves.

---

### Edge Cases

- The conversation reference is missing or empty when the form opens: the form does not allow a
  report to be sent and surfaces an error rather than sending an orphan report.
- The user double-taps submit: only one report is sent (submission is locked while in progress).
- The user backs out of the form before submitting: no report is sent.
- A note that is only whitespace is treated as no note (not sent as a note).
- The reason list is fixed and predefined; the user cannot submit a reason outside that list.
- Very long notes are capped to a maximum length before submission is allowed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present a report form scoped to a single, specific conversation identified
  when the form is opened.
- **FR-002**: System MUST let the user select exactly one reason from a fixed, predefined list of
  report reasons.
- **FR-003**: System MUST let the user optionally enter a free-text note describing the problem in
  more detail.
- **FR-004**: System MUST prevent submission until a valid reason has been selected, and MUST
  communicate that a reason is required when the user attempts to submit without one.
- **FR-005**: System MUST treat a whitespace-only note as no note, and MUST enforce a maximum note
  length, blocking submission with a clear message when the note is too long.
- **FR-006**: System MUST associate every submitted report with the exact conversation the form was
  opened for, and MUST NOT allow submission when no valid conversation reference is present.
- **FR-007**: System MUST show a clear success confirmation when a report is sent successfully and
  return the user to the screen they opened the report from upon acknowledgement.
- **FR-008**: System MUST show a clear, distinct error message when a report fails to send, without
  showing a success confirmation.
- **FR-009**: System MUST preserve the user's selected reason and entered note after a failed
  attempt so the report can be retried without re-entering data.
- **FR-010**: System MUST indicate an in-progress state during submission and MUST prevent duplicate
  submissions while one is in flight.
- **FR-011**: System MUST present all user-facing text (reasons, labels, validation, confirmation,
  and error messages) in the user's selected app language (Vietnamese or English).

### Key Entities *(include if feature involves data)*

- **Report**: A user's complaint about a conversation. Attributes: the conversation it refers to,
  the chosen reason, and an optional note. A report is a one-time submission, not persisted on the
  device after sending.
- **Report Reason**: A predefined choice describing why the conversation is being reported (e.g.
  the number does not exist, the message is advertising, or other). Has a stable identifier and a
  human-readable, localized label.
- **Conversation (reference only)**: The conversation being reported, identified by its conversation
  identifier. This feature only references it; it does not own or modify conversation data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can complete a report (open form → pick reason → submit → see confirmation) in
  under 20 seconds and within 5 interactions.
- **SC-002**: 100% of submitted reports reference the conversation the form was opened for (no
  mismatched or orphan reports).
- **SC-003**: 100% of submit attempts without a selected reason are blocked before any send occurs.
- **SC-004**: After a failed submission, 100% of the time the previously entered reason and note are
  still present for retry.
- **SC-005**: Every submission results in exactly one of two clearly distinguishable outcomes — a
  success confirmation or an error message — and never both, and never zero.
- **SC-006**: No submission attempt results in more than one report being sent, even on rapid
  repeated taps.

## Assumptions

- A signed-in user with a valid session opens the form from a conversation context (e.g. a chat or
  conversation header), so the conversation identifier is available as an input to the form.
- The set of report reasons is small, fixed, and predefined for v1 (mirroring the legacy options:
  number does not exist, advertising, other); managing reasons dynamically is out of scope.
- The note is optional and free-text; there is a reasonable maximum length to keep reports concise.
- Reports are sent to the existing notification/conversation backend and are not stored or queued on
  the device; offline submission and retry queues are out of scope for v1.
- The user does not see the status or outcome of their report after submission beyond the immediate
  success/error feedback (no report history screen in v1).
- Localization covers Vietnamese and English, matching the rest of the app.
