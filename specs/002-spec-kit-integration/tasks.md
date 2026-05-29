---
description: "Task list for Spec Kit Integration"
---

# Tasks: Spec Kit Integration

**Input**: Design documents from `/specs/002-spec-kit-integration/`

**Prerequisites**: plan.md (required), spec.md (required for user stories)

**Tests**: None. This is a process/tooling foundation feature with no runtime code; validation is by inspection and dry-run, per plan.md.

**Organization**: Tasks are grouped by user story so each can be verified independently. Most assets are already installed by the `specify` CLI; tasks here are verification, gap-filling, and documentation against the real installed files.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Paths are absolute-from-repo-root under `kiddihub-v2/`.

## Path Conventions

- Tooling: `.specify/` and `.claude/skills/`
- Per-feature artifacts: `specs/NNN-feature-name/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the Spec Kit installation is present and intact before relying on it.

- [ ] T001 Confirm `.specify/init-options.json` and `.specify/integration.json` declare `ai=claude`, `branch_numbering=sequential`, `script=sh`, `speckit_version 0.8.18.dev0`.
- [ ] T002 [P] Verify the five templates exist in `.specify/templates/`: `spec-template.md`, `plan-template.md`, `tasks-template.md`, `constitution-template.md`, `checklist-template.md`.
- [ ] T003 [P] Verify the nine skills exist under `.claude/skills/`: `speckit-constitution`, `speckit-specify`, `speckit-clarify`, `speckit-plan`, `speckit-tasks`, `speckit-implement`, `speckit-analyze`, `speckit-checklist`, `speckit-taskstoissues`.
- [ ] T004 Confirm `specs/` exists at repo root and houses one folder per feature (003, 005, 006 already present).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Make the bundled scripts runnable and the constitution the active source of truth. Everything downstream depends on these.

**⚠️ CRITICAL**: No user story verification can pass until this phase is complete.

- [ ] T005 Mark all `.specify/scripts/bash/*.sh` executable and confirm shebang `#!/usr/bin/env bash` (`create-new-feature.sh`, `setup-plan.sh`, `setup-tasks.sh`, `check-prerequisites.sh`, `common.sh`).
- [ ] T006 [P] Confirm `.specify/scripts/bash/common.sh` resolves repo root, feature paths, and templates (`get_repo_root`, `get_feature_paths`, `resolve_template`, `feature_json_matches_feature_dir`).
- [ ] T007 [P] Confirm `.specify/memory/constitution.md` is present at v1.0.0 and is the document referenced by the plan step's Constitution Check.
- [ ] T008 Confirm `jq` fallbacks exist in the scripts so JSON output works without `jq` installed.

**Checkpoint**: Scripts are executable, templates resolve, and the constitution is in place — user story verification can begin.

---

## Phase 3: User Story 1 - Contributor scaffolds a feature through the flow (Priority: P1) 🎯 MVP

**Goal**: A contributor can run specify → plan → tasks and get correctly scaffolded artifacts in a per-feature folder, with prerequisite gating.

**Independent Test**: Dry-run/throwaway run of specify, then plan, then tasks; confirm `spec.md`, `plan.md`, `tasks.md` appear in one folder built from the templates, and that out-of-order runs fail clearly.

### Implementation for User Story 1

- [ ] T009 [US1] Verify `speckit-specify` flow: `.claude/skills/speckit-specify/SKILL.md` + `.specify/scripts/bash/create-new-feature.sh` create `specs/NNN-name/spec.md` from `spec-template.md` and pin the dir in `.specify/feature.json`.
- [ ] T010 [US1] Verify `speckit-plan` flow: `.specify/scripts/bash/setup-plan.sh` resolves the feature dir and copies `plan-template.md` into it; confirm via `.claude/skills/speckit-plan/SKILL.md`.
- [ ] T011 [US1] Verify `speckit-tasks` flow: `.specify/scripts/bash/setup-tasks.sh` requires both `spec.md` and `plan.md` and resolves `tasks-template.md`; confirm it hard-fails when `plan.md` is absent (prerequisite gate).
- [ ] T012 [P] [US1] Verify `.specify/scripts/bash/check-prerequisites.sh` reports a clear, actionable message when a prerequisite step has not been run.
- [ ] T013 [US1] Run `create-new-feature.sh --dry-run --json` against a throwaway description and confirm it returns `BRANCH_NAME`, `SPEC_FILE`, `FEATURE_NUM` without mutating the repo.
- [ ] T014 [US1] Confirm generated artifacts preserve template section headings/ordering (FR-014) by comparing a freshly scaffolded `spec.md` to `spec-template.md`.

**Checkpoint**: The specify → plan → tasks flow produces correctly structured artifacts and gates prerequisites — MVP complete.

---

## Phase 4: User Story 2 - Constitution encodes V2 rules and gates plans (Priority: P2)

**Goal**: The constitution states all V2 non-negotiables and every plan is checked against it, recording any justified deviation.

**Independent Test**: Read the constitution for all six rules; run the plan step and confirm the resulting plan contains a Constitution Check with pass/fail per principle and a Complexity Tracking slot for justified violations.

### Implementation for User Story 2

- [ ] T015 [US2] Verify `.specify/memory/constitution.md` articulates all six rules: server-vs-client state separation, file-based routing, framework-agnostic singletons, validated env config, native-only (no web), and dev-client-only.
- [ ] T016 [US2] Confirm `.claude/skills/speckit-plan/SKILL.md` instructs the plan step to produce a Constitution Check section evaluated against `.specify/memory/constitution.md`.
- [ ] T017 [US2] Confirm `.specify/templates/plan-template.md` includes both a Constitution Check section and a Complexity Tracking table for recording justified violations (FR-012).
- [ ] T018 [P] [US2] Confirm `CLAUDE.md` day-to-day conventions stay consistent with the constitution (constitution Governance clause).
- [ ] T019 [P] [US2] Verify `.specify/templates/constitution-template.md` exists so amendments via `/speckit-constitution` follow a consistent structure and bump the version.

**Checkpoint**: The constitution gates plans and deviations require recorded justification.

---

## Phase 5: User Story 3 - Sequential numbered folders and optional branches (Priority: P3)

**Goal**: New features get the next unused three-digit prefix, a clean slug, and optionally a matching branch; artifact creation never blocks on git.

**Independent Test**: Trigger feature creation and confirm next-number selection across folders + branches, slug derivation, and graceful skip when git is unavailable.

### Implementation for User Story 3

- [ ] T020 [US3] Verify `create-new-feature.sh` numbering takes the max across `specs/*` (`get_highest_from_specs`) and git branches (`get_highest_from_branches`/`get_highest_from_remote_refs`) then `+1`, formatted `printf "%03d"` with base-10 forcing.
- [ ] T021 [P] [US3] Verify `generate_branch_name` slug logic: lowercase, stop-word removal, drop sub-3-char non-acronyms, first 3–4 words joined with hyphens.
- [ ] T022 [P] [US3] Verify graceful git degradation: when `has_git` is false, branch creation is skipped with a warning but the feature folder and `spec.md` are still created (FR-010).
- [ ] T023 [US3] Confirm empty/whitespace-only descriptions are rejected with a clear error (no unnamed folder created).
- [ ] T024 [US3] Confirm existing-folder/existing-branch collisions do not silently overwrite (branch-exists path errors or, with `--allow-existing-branch`, switches; spec file is not overwritten if present).

**Checkpoint**: Numbering, slugging, and branch handling all behave per spec.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Lock in the integration and make it self-documenting for future contributors.

- [ ] T025 [P] Confirm `.specify/integrations/claude.manifest.json` and `speckit.manifest.json` hashes match the installed files (integrity check after any edit).
- [ ] T026 [P] Confirm `.specify/workflows/speckit/workflow.yml` defines the gated `specify → review → plan → review → tasks → implement` cycle and is listed in `workflow-registry.json`.
- [ ] T027 Document the flow and numbering convention for contributors in `CLAUDE.md` (how to start a feature, where artifacts live, the `001` scaffold / `002` spec-kit ordering).
- [ ] T028 Run an end-to-end throwaway pass (specify → plan → tasks) and delete the scratch folder, confirming SC-001 (<15 min) and SC-004 (no malformed artifacts on out-of-order runs).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories.
- **User Stories (Phase 3–5)**: All depend on Foundational. US1 is the MVP; US2 and US3 build on a working flow but are independently verifiable.
- **Polish (Phase 6)**: Depends on the user stories being verified.

### User Story Dependencies

- **US1 (P1)**: Depends only on Foundational. Delivers the core scaffold flow (MVP).
- **US2 (P2)**: Depends on Foundational; conceptually builds on US1 (there must be a plan to gate) but the constitution and plan template can be verified independently.
- **US3 (P3)**: Depends on Foundational; verifiable independently via dry-run of `create-new-feature.sh`.

### Parallel Opportunities

- T002, T003 (Setup) can run together.
- T006, T007 (Foundational) can run together.
- Within US1: T012 runs parallel to the other US1 checks (different concern).
- Within US2: T018, T019 are parallel.
- Within US3: T021, T022 are parallel.
- Polish: T025, T026 are parallel.
- Once Foundational is done, US1/US2/US3 verification can proceed in parallel by different contributors.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational (scripts executable, templates resolve, constitution present).
3. Complete Phase 3: US1 — verify specify → plan → tasks and prerequisite gating.
4. STOP and VALIDATE: scaffold a throwaway feature end to end.

### Incremental Delivery

1. Setup + Foundational → tooling proven runnable.
2. US1 → scaffold flow works (MVP).
3. US2 → constitution gating proven.
4. US3 → numbering/branching proven.
5. Polish → documented and integrity-checked.

---

## Notes

- [P] tasks touch different files / concerns with no ordering dependency.
- Most assets are pre-installed by the `specify` CLI; tasks are verification and documentation, not green-field creation.
- No automated tests: validation is by inspection and dry-run, consistent with plan.md.
- `.specify/extensions.yml` is absent, so branch creation is driven directly by `create-new-feature.sh` rather than an automatic `before_specify` hook.
