# Feature Specification: Spec Kit Integration

**Feature Branch**: `002-spec-kit-integration`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Wire GitHub Spec Kit into the repo so every later feature uses the constitution → specify → clarify → plan → tasks → implement flow."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Contributor scaffolds a feature through the spec-driven flow (Priority: P1)

A contributor starts work on a new feature. Instead of writing code first, they invoke the specify command with a short description, then the plan command, then the tasks command. Each step produces a correctly structured document in a dedicated per-feature folder, so the contributor ends up with a spec, a plan, and a task list ready to implement before touching application code.

**Why this priority**: This is the entire point of the feature. Without a working specify → plan → tasks flow that emits correctly scaffolded artifacts, none of the downstream discipline (review gates, traceable tasks, constitution enforcement) can exist. It is the minimum viable slice that delivers value on its own.

**Independent Test**: Can be fully tested by running the specify command on a throwaway description and confirming a new per-feature folder is created containing a `spec.md` built from the project's spec template; then running the plan command and confirming a `plan.md` appears in the same folder; then running the tasks command and confirming a `tasks.md` appears. No application code change is required to demonstrate value.

**Acceptance Scenarios**:

1. **Given** a contributor with a one-line feature description, **When** they run the specify command, **Then** a new feature folder is created under the specs area and a `spec.md` populated from the spec template is placed inside it.
2. **Given** an existing feature folder containing a `spec.md`, **When** the contributor runs the plan command, **Then** a `plan.md` built from the plan template appears in that same folder and references the spec.
3. **Given** a feature folder containing both `spec.md` and `plan.md`, **When** the contributor runs the tasks command, **Then** a `tasks.md` built from the tasks template appears in that same folder, organized by the user stories from the spec.
4. **Given** the tasks command is run before a plan exists, **When** the prerequisite check runs, **Then** the contributor is told a plan must be created first and no malformed artifact is produced.

---

### User Story 2 - The project constitution encodes V2 rules and gates plans (Priority: P2)

A reviewer needs confidence that every plan respects the V2 architecture decisions (separation of server vs client state, file-based routing, framework-agnostic singletons, validated config, native-only delivery). The constitution document captures these rules in one authoritative place, and the planning step explicitly checks each plan against them, recording any deviation with a justification.

**Why this priority**: The flow from Story 1 is only valuable if it steers work toward the agreed architecture. The constitution turns shared intent into an enforceable gate. It depends on Story 1 existing (there must be a plan to gate) but adds the quality guarantee that justifies the whole process.

**Independent Test**: Can be tested by reading the constitution and confirming it states each non-negotiable rule, then running the plan command on a sample feature and confirming the resulting plan contains a constitution-check section that evaluates the plan against those rules and records any exception with a justification.

**Acceptance Scenarios**:

1. **Given** the constitution document, **When** a reviewer reads it, **Then** it clearly articulates the separation of server-managed data from client/session state, file-based routing, framework-agnostic side-effect singletons, validated environment configuration, native-only (no web) delivery, and a custom-development-build-only policy.
2. **Given** a plan being authored, **When** the planning step runs, **Then** the plan includes an explicit constitution check that passes or, if it must deviate, records the violation and its justification in a tracked location.
3. **Given** a plan that silently violates a constitution rule with no recorded justification, **When** it is reviewed, **Then** it is treated as not ready and must be revised.

---

### User Story 3 - New features get sequential numbered folders and optional branches (Priority: P3)

When a contributor starts a new feature, the tooling assigns the next sequential three-digit number, names the folder `NNN-short-name`, and can optionally create a matching git branch, so feature artifacts stay ordered, collision-free, and easy to correlate with version control history.

**Why this priority**: Ordering and naming consistency make the growing set of features navigable and prevent two contributors from colliding on the same number. It is valuable polish on top of the core flow but not required to produce a single correct artifact, so it is the lowest of the three.

**Independent Test**: Can be tested by inspecting the existing numbered folders, then triggering a new feature creation and confirming the new folder uses the next unused three-digit prefix and a slugified short name, and that branch creation either occurs or is cleanly skipped without blocking artifact creation.

**Acceptance Scenarios**:

1. **Given** existing feature folders numbered up to a known maximum, **When** a new feature is created, **Then** its folder uses the next available three-digit number followed by a hyphen and a slugified short name.
2. **Given** a feature description containing filler words, **When** the short name is derived, **Then** filler words are dropped and a concise, lowercase, hyphen-separated name results.
3. **Given** the repository has version control available, **When** a new feature is created, **Then** a correspondingly named branch may be created; **And given** version control is unavailable or branch creation fails, **Then** the feature folder and starting document are still created and the contributor is informed branch creation was skipped.

---

### Edge Cases

- What happens when a feature folder for the requested name already exists? The flow must not silently overwrite an existing spec; it either reuses the existing artifact or fails clearly.
- What happens when the next number would collide with an existing branch from another contributor? Numbering accounts for both existing folders and known branches so the chosen number is unused across both.
- How does the system handle a planning step run in a folder that has no spec? It must report the missing prerequisite rather than emit an empty or malformed plan.
- How does the system handle an empty or whitespace-only feature description? It must reject the request with a clear error rather than create an unnamed folder.
- What happens when a plan must legitimately break a constitution rule? The deviation is permitted only when recorded with an explicit justification; an unrecorded deviation is a failure.
- How does the flow behave when the spec template, plan template, or tasks template is missing? It must surface the missing template clearly instead of producing an empty document with no structure.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST provide a discoverable set of authoring commands covering, at minimum, constitution editing, specifying, clarifying, planning, task generation, and implementation, each invocable by contributors.
- **FR-002**: The specify command MUST create a per-feature folder and populate it with a starting specification document derived from the shared specification template.
- **FR-003**: The plan command MUST create a plan document, derived from the shared plan template, inside the same per-feature folder and refuse to proceed if no specification exists.
- **FR-004**: The tasks command MUST create a task list, derived from the shared tasks template, inside the same per-feature folder and refuse to proceed if no plan exists.
- **FR-005**: All authoring scripts MUST be executable and runnable on the contributor's machine without additional installation steps beyond what the scaffold provides.
- **FR-006**: The shared specification, plan, tasks, constitution, and checklist templates MUST be present and used as the source structure for generated artifacts.
- **FR-007**: All feature artifacts MUST live in a single specifications area, one folder per feature, so features remain isolated and individually reviewable.
- **FR-008**: New feature folders MUST be named with a sequential three-digit numeric prefix that is the next value unused across both existing folders and known branches, followed by a slugified short name.
- **FR-009**: The numbering routine MUST derive a concise short name from the feature description by removing filler words and producing a lowercase hyphen-separated slug.
- **FR-010**: Feature creation MAY create a matching version-control branch, but artifact creation MUST still succeed and inform the contributor when branch creation is unavailable or fails.
- **FR-011**: The constitution MUST articulate the V2 non-negotiable rules: server-managed data and client/session state are stored separately; navigation is file-based; side-effectful subsystems are framework-agnostic singletons; environment configuration is validated and fails fast; the product targets native platforms only with no web target; and the app runs only as a custom development build, never a generic preview runtime.
- **FR-012**: The plan command MUST evaluate each plan against the constitution and record the outcome; any permitted deviation MUST be accompanied by a recorded justification.
- **FR-013**: The flow MUST guard each step's prerequisites (spec before plan, plan before tasks) and report a clear, actionable message when a prerequisite is missing.
- **FR-014**: Generated artifacts MUST keep the section structure and ordering of their source templates, with placeholders replaced by concrete feature content.

### Key Entities *(include if feature involves data)*

- **Feature Folder**: A single directory representing one feature, identified by a three-digit number and a short name; holds all artifacts for that feature.
- **Specification Artifact**: The technology-agnostic description of what a feature does and why (user stories, requirements, success criteria) for one feature folder.
- **Plan Artifact**: The implementation approach for a feature, including the constitution check result; bound to exactly one specification.
- **Tasks Artifact**: The ordered, story-grouped task list derived from a plan and specification; bound to exactly one feature folder.
- **Constitution**: The single authoritative document of project-wide non-negotiable rules that every plan is checked against; versioned and amendable.
- **Template Set**: The reusable source structures (specification, plan, tasks, constitution, checklist) from which artifacts are generated.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A contributor unfamiliar with the flow can produce a fully scaffolded specification, plan, and task list for a sample feature in under 15 minutes using only the in-repo commands and templates.
- **SC-002**: 100% of feature folders created through the flow follow the sequential three-digit numbering convention with no duplicate numbers across folders and branches.
- **SC-003**: Every generated plan contains a completed constitution-check result, and any rule deviation is paired with a recorded justification; the rate of plans missing this is zero.
- **SC-004**: Running a step out of order (planning with no spec, tasks with no plan) results in a clear error and produces zero malformed artifacts in 100% of attempts.
- **SC-005**: All six core authoring commands are present and runnable, verified by a single inspection of the commands directory, with no missing or non-executable entries.
- **SC-006**: Every generated artifact preserves the section headings and ordering of its source template, verified by comparing the generated document's section list to the template's.

## Assumptions

- Contributors work in a single shared repository and run the authoring commands from their local development environment.
- The scaffold tooling that bundles the templates, scripts, and commands has already been installed into the repository; this feature documents and validates that integration rather than building the tooling from scratch.
- A version-control system is normally available, but the flow must degrade gracefully when it is not.
- The sequential numbering convention (three-digit prefix) is the chosen default over timestamp-based naming.
- The constitution already exists in the repository and is the authoritative source of project rules; this feature ensures it gates plans rather than redefining the rules.
- The first foundation feature (the scaffold itself) occupies number 001, so this integration feature is number 002 and later features continue sequentially.
