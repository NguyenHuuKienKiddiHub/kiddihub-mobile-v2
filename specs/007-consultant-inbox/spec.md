# Feature Specification: Consultant Inbox

**Feature Branch**: `007-consultant-inbox`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Consultant inbox of incoming care-request conversations with filters, pagination, and live updates."

## User Scenarios & Testing *(mandatory)*

A school consultant works an inbox of incoming care requests. Each request is a conversation
started by a visitor (a prospective parent) who described what kind of school or center they
are looking for: the category of school, the study program, a tuition range, the child's age,
and a location. The consultant scans the inbox newest-first, narrows it with filters when the
volume is high, and opens a request to chat with the visitor. New requests must surface live so
the consultant can respond quickly while the lead is warm.

### User Story 1 - See and open assigned care requests (Priority: P1)

A consultant opens their inbox and sees the care-request conversations assigned to them, ordered
by most recent activity first. Each item shows who the visitor is and the key details of what
they are looking for, plus the latest message and whether it is still unread. The consultant taps
a request and lands in the full conversation thread to reply.

**Why this priority**: This is the core of the consultant product. Without a working list of
assigned requests that can be read and opened, there is nothing for the consultant to act on.
It is the minimum slice that delivers value on its own.

**Independent Test**: Sign in as a consultant who has at least one assigned care request, open the
inbox, confirm the list shows visitor identity plus request details (category, tuition, age,
program, location) and an unread indicator, tap a request, and confirm the shared chat thread for
that conversation opens.

**Acceptance Scenarios**:

1. **Given** a signed-in consultant with assigned care requests, **When** they open the inbox,
   **Then** the requests are listed ordered by most recent activity first.
2. **Given** the inbox is shown, **When** an item is displayed, **Then** it shows the visitor's
   display identity, the school category, the latest-message preview, and an unread indication
   when the request has not yet been read.
3. **Given** the inbox is shown and a request carries care-request details, **When** the item is
   displayed, **Then** it shows the available tuition range, child age range, study program, and
   location for that request.
4. **Given** the inbox is shown, **When** the consultant taps a request, **Then** the shared
   conversation thread opens for that conversation in consultant context.
5. **Given** an unread request, **When** the consultant opens it, **Then** it is marked as read
   and its unread indication is cleared.
6. **Given** a consultant with no assigned requests, **When** they open the inbox, **Then** a
   friendly empty state is shown rather than a spinner or an error.

---

### User Story 2 - Filter and page through the inbox (Priority: P2)

When the inbox is large, the consultant narrows it by school category, study program, tuition
range, and child age, in any combination. The filtered list loads in pages as they scroll, and
selecting or clearing a filter restarts the list from the top for the new criteria.

**Why this priority**: Filtering and pagination make a busy inbox workable, but the inbox is
already usable for a low-volume consultant with just P1. These behaviors build directly on P1.

**Independent Test**: With more assigned requests than fit one page and a mix of categories,
apply a category filter, then add a tuition filter, verify only matching requests show from the
top, scroll to load the next page, and clear the filters to confirm the full list returns.

**Acceptance Scenarios**:

1. **Given** the inbox is shown, **When** the consultant selects a school-category filter, **Then**
   the list reloads from the top showing only requests matching that category.
2. **Given** a filter is applied, **When** the consultant adds a second filter (program, tuition,
   or child age), **Then** the list shows only requests matching all applied filters.
3. **Given** a filtered list with more results than one page, **When** the consultant scrolls to
   the end, **Then** the next page of matching results is appended with no duplicates, stopping
   cleanly when no more pages exist.
4. **Given** filters are applied, **When** the consultant clears a filter (selects "all"), **Then**
   the list reloads from the top for the relaxed criteria.
5. **Given** a filter combination that matches nothing, **When** results return, **Then** an empty
   state for that filter is shown, and clearing the filter restores results.

---

### User Story 3 - New requests arrive live and move to top (Priority: P3)

While the consultant has the inbox open, a brand-new care request or new activity on an existing
one arrives without any manual refresh: the affected request appears (or updates its preview and
timestamp), moves to the top of the list, and shows as unread.

**Why this priority**: Live arrival keeps leads warm and removes manual refreshing, but the inbox
still functions with pull-to-refresh without it. It layers on top of P1/P2.

**Independent Test**: With the inbox open, have a new care request created (or a new message sent
to an existing request) for the signed-in consultant, and verify the item appears or updates at
the top of the list as unread within a second, without refreshing.

**Acceptance Scenarios**:

1. **Given** the inbox is open, **When** a new care request arrives for this consultant, **Then**
   it is inserted at the top of the list and shown as unread, in real time.
2. **Given** the inbox is open and a request already exists in the list, **When** new activity
   arrives for it, **Then** its latest-message preview and timestamp update, it moves to the top,
   and it is flagged unread (unless it is the request currently open).
3. **Given** several live updates arrive in quick succession, **When** they are applied, **Then**
   the list remains correctly ordered by most recent activity with no duplicate items.
4. **Given** a filtered inbox is open, **When** a live update arrives, **Then** the visible list
   reflects the update consistently with the applied filter without showing items that contradict
   the active filter.

---

### Edge Cases

- **Empty inbox / empty filtered result**: Distinct, friendly empty states; never a perpetual
  spinner or an error.
- **Missing request details**: A request with no care-request metadata, no visitor name, or no
  avatar still renders cleanly using available fallbacks (e.g. phone, or a generic label/avatar).
- **End of pages**: Reaching the last page must stop further loads with no error and no flicker.
- **Filter change mid-pagination**: Changing a filter while a page load is pending must not append
  the prior criteria's results to the new list.
- **Live update for an item not on the current (filtered/paged) list**: Must be inserted/moved
  correctly when it belongs, and must not corrupt ordering when it does not match the filter.
- **Duplicate or out-of-order live events**: De-duplication and re-sorting must remain correct.
- **Opening a request as a near-simultaneous update arrives**: Marking read on open must not be
  lost by an inbound update, and vice versa.
- **Reconnect after a dropped connection**: On reconnect, the inbox should reflect requests/updates
  missed while disconnected (via refresh or rejoin), without duplicating items.
- **Identity resolution**: When the signed-in consultant identity is not yet resolved, the inbox
  must not attempt to load and must show a loading state, then load once identity is known.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST present the care-request conversations assigned to the signed-in
  consultant, ordered by most recent activity first.
- **FR-002**: The inbox MUST load in pages and support loading additional pages as the consultant
  scrolls, stopping cleanly when no more pages exist.
- **FR-003**: Each inbox item MUST show the visitor's display identity (name, with phone as a
  fallback), the school category, the latest-message preview, and an unread indication when
  applicable.
- **FR-004**: Each inbox item MUST display the care-request details when present: tuition range,
  child age range, study program, and location (resolved by the most specific available place,
  then district, then province).
- **FR-005**: The system MUST allow the consultant to filter the inbox by school category, study
  program, tuition range, and child age, in any combination, including a "clear/all" choice per
  filter.
- **FR-006**: Selecting or clearing any filter MUST reload the list from the first page for the
  new filter criteria, and MUST NOT mix results from a previous filter combination.
- **FR-007**: Paginated results MUST be de-duplicated by conversation identifier so the same
  request never appears twice while appending pages.
- **FR-008**: The system MUST allow the consultant to refresh the inbox for the current filter
  criteria (e.g. pull-to-refresh), reloading from the first page.
- **FR-009**: Opening a request MUST navigate to the shared conversation thread in consultant
  context (so the thread loads consultant-side messages and behavior).
- **FR-010**: Opening an unread request MUST mark it as read and clear its unread indication.
- **FR-011**: On a live new-request or request-update event for the consultant, the system MUST
  update the affected item's latest-message preview and timestamp, move it to the top of the list,
  and flag it unread when it is not the request currently open; a request not already present MUST
  be inserted at the top.
- **FR-012**: After any live insert, move, or update, the list MUST remain correctly ordered by
  most recent activity first, with no duplicate items.
- **FR-013**: A live update MAY carry updated visitor identity and care-request details; when
  present, the system MUST merge them into the existing item without discarding previously known
  details.
- **FR-014**: The system MUST present empty, loading, and "identity not resolved" states distinctly.
- **FR-015**: Filter selections MUST persist across the session so returning to the inbox restores
  the consultant's last-used filters.
- **FR-016**: List ordering and pagination state MUST be isolated per filter combination so that
  switching filters or returning to a prior filter never shows the wrong criteria's results.
- **FR-017**: Latest-message previews and any inline-formatted content MUST render safely.

### Key Entities *(include if feature involves data)*

- **Care-Request Conversation (inbox item)**: One incoming request thread assigned to a consultant.
  Key attributes: unique conversation identifier; owning node type (consultant) and the assigned
  consultant identifier; visitor identifier and visitor display identity (name, avatar); latest
  message preview; last-activity timestamp (drives ordering); read/seen status (drives unread
  indicator); optional contact phone; and an embedded care-request detail.
- **School Care Request (detail)**: The visitor's stated need. Key attributes: school category;
  study program; tuition range (minimum and maximum); child age range (from/to); and location
  resolved by the most specific of place, district, or province (each with an identifier and a
  display name). Belongs to exactly one care-request conversation.
- **Visitor**: The prospective parent who started the request. Key attributes: display name and
  avatar; phone may serve as a fallback identity. Referenced by the conversation.
- **Inbox Filter Criteria**: The consultant's current narrowing of the inbox. Key attributes:
  selected school category, selected study program, selected tuition range, selected child age
  range. A session/UI selection, not part of the conversation data; drives which results load.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: When a consultant with assigned requests opens the inbox, the list is visible and
  correctly ordered (newest activity first) within 2 seconds on a normal connection.
- **SC-002**: Applying or changing a filter shows results matching the new criteria from the top
  within 2 seconds, with zero items from the previous criteria shown.
- **SC-003**: Scrolling appends the next page in under 1 second and stops cleanly at the end of
  results with no error and no duplicate items, in 100% of test runs.
- **SC-004**: A new or updated request for the consultant appears at the top of the inbox, with the
  correct preview, order, and unread flag, within 1 second of the event, in 100% of cases.
- **SC-005**: Across pagination and live events, no request is ever shown more than once (0 visible
  duplicates) in 100% of test inboxes.
- **SC-006**: Opening an unread request clears its unread indicator within 1 second and lands the
  consultant in the correct conversation thread.
- **SC-007**: Returning to the inbox within a session restores the consultant's previously selected
  filters in 100% of cases.

## Assumptions

- Care-request conversations assigned to a consultant are served by the existing backend with
  page-based pagination and accept category, program, tuition-range, and child-age filter
  parameters.
- The signed-in consultant identity (used to scope the inbox) is provided by the upstream
  authentication/role feature.
- Real-time new-request and request-update signals are available over the existing real-time
  channel (the same transport used for chat and calls), scoped to the consultant.
- The shared conversation thread (chat detail) is provided by the parent-conversations-and-chat
  feature and is reused here in consultant context; specifying the thread itself is out of scope.
- Reference lists for categories, study programs, tuition ranges, and child-age ranges are
  available to the client to render filter choices and to label request details.
- Timestamps are normalized to a comparable form for sorting; the most recent activity drives
  ordering.
- Network connectivity may be intermittent; the design must degrade gracefully (clear empty/error
  states, refresh/rejoin on reconnect).
</content>
</invoke>
