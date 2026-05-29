# Implementation Plan: Spec Kit Integration

**Branch**: `002-spec-kit-integration` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-spec-kit-integration/spec.md`

## Summary

Wire GitHub Spec Kit into the KiddiHub V2 repository so every later feature follows the
`constitution → specify → clarify → plan → tasks → implement` flow. The Spec Kit assets
were installed via the `specify` CLI (`speckit_version 0.8.18.dev0`, integration `claude`,
script flavor `sh`, sequential branch numbering) and now live under `.specify/` (memory,
templates, scripts, workflows, integration manifests) and `.claude/skills/speckit-*`. This
plan documents the bundled assets, validates them against the V2 constitution, and records
the numbering convention so contributors can rely on the flow. No application runtime code
is touched: this is a process/foundation feature whose deliverable is the working tooling
plus its documentation.

## Technical Context

**Language/Version**: Bash scripts (`#!/usr/bin/env bash`) for the `.specify/scripts/bash/*`
tooling; Markdown for templates, skills, and constitution. The application this tooling
serves runs on Expo SDK 54 / React Native 0.81.x / React 19 (New Architecture ON), TypeScript
in `strict` mode — but this feature ships no app code.

**Primary Dependencies**: The `specify` CLI (installer, already run). Runtime app stack the
constitution gates: `expo-router` (typed routes), `zustand` + `immer` (+ persist via
`platformStorage`), `@tanstack/react-query` (+ AsyncStorage persister), `axios` (API + noti
clients), `react-hook-form` + `zod`. Tooling requires only bash, `git`, and optionally `jq`
(scripts fall back to manual JSON escaping when `jq` is absent).

**Storage**: Filesystem only. Artifacts persist as Markdown under `specs/NNN-feature-name/`.
The active feature is pinned in `.specify/feature.json` by the specify command so downstream
commands locate it without relying on the git branch name.

**Testing**: No automated tests for this feature (process tooling). Validation is by
inspection: run specify/plan/tasks on a throwaway description and confirm the scaffolded
artifacts and prerequisite gating behave per the spec.

**Target Platform**: Contributor developer machines (macOS/Linux shell). The product itself
targets iOS + Android only — no web.

**Project Type**: Mobile app (Expo Router native) with a repo-level spec-driven-development
tooling layer. This feature concerns the tooling layer.

**Performance Goals**: A full specify → plan → tasks scaffold for a new feature completes in
seconds; a new contributor reaches a complete artifact set in under 15 minutes (SC-001).

**Constraints**: Scripts must be executable and self-contained (FR-005). Numbering must be
collision-free across both existing `specs/` folders and known git branches (FR-008). The
flow must degrade gracefully when git is unavailable (FR-010).

**Scale/Scope**: One repository, a growing set of sequentially numbered feature folders
(currently 003, 005, 006 exist alongside this 002). Nine bundled skills, five bundled bash
scripts, five templates, one constitution, one workflow.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

This feature ships no app runtime code, so the five principles are evaluated for whether the
tooling **enables and enforces** them rather than implements them:

- **I. Server State vs Client State Are Separate** — N/A to ship; the tooling enforces it by
  requiring each plan to declare server-state-in-React-Query vs client-state-in-Zustand. PASS
  (constitution Principle I is the authoritative rule the plan-check applies).
- **II. File-Based Routing via Expo Router** — N/A to ship; enforced via the constitution
  check that later plans run. PASS.
- **III. Framework-Agnostic Singletons** — N/A to ship; enforced via constitution check. PASS.
- **IV. Validated Config & Typed Boundaries** — N/A to ship (no env reads, no API). The
  tooling's own config (`.specify/init-options.json`, `integration.json`) is static JSON, not
  runtime env. PASS.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — N/A to ship (no native
  modules). PASS.
- **Development Workflow rule** — directly satisfied: this feature *is* the mechanism that
  makes `/speckit-*` the mandated workflow and numbered `specs/NNN-feature-name/` the home for
  every feature. PASS.

No violations. Complexity Tracking table omitted (nothing to justify).

## Project Structure

### Documentation (this feature)

```text
specs/002-spec-kit-integration/
├── spec.md              # Feature specification (already written)
├── plan.md              # This file
└── tasks.md             # Task list
```

No `research.md`, `data-model.md`, `quickstart.md`, or `contracts/` — this is a low-risk
process feature with no data model and no API surface.

### Source Code (repository root)

This feature touches only the Spec Kit tooling layer, not application source. The relevant
real paths already present in `kiddihub-v2/`:

```text
.specify/
├── memory/
│   └── constitution.md                 # V2 rules; gates every plan (Principle source)
├── templates/
│   ├── spec-template.md                # structure for spec.md
│   ├── plan-template.md                # structure for plan.md
│   ├── tasks-template.md               # structure for tasks.md
│   ├── constitution-template.md        # structure for constitution amendments
│   └── checklist-template.md           # structure for /speckit-checklist
├── scripts/bash/
│   ├── create-new-feature.sh           # computes next NNN, slugifies name, creates folder + branch
│   ├── setup-plan.sh                   # resolves feature dir, copies plan template
│   ├── setup-tasks.sh                  # validates spec+plan exist, resolves tasks template
│   ├── check-prerequisites.sh          # prerequisite gating for downstream steps
│   └── common.sh                       # shared path/branch/template-resolution helpers
├── workflows/
│   ├── speckit/workflow.yml            # specify → review → plan → review → tasks → implement
│   └── workflow-registry.json
├── integrations/
│   ├── claude.manifest.json            # tracks installed .claude/skills/* + hashes
│   └── speckit.manifest.json           # tracks installed .specify/scripts + templates + hashes
├── init-options.json                   # ai=claude, branch_numbering=sequential, script=sh, speckit 0.8.18.dev0
└── integration.json                    # installed integrations + invoke separator "-"

.claude/skills/
├── speckit-constitution/SKILL.md
├── speckit-specify/SKILL.md
├── speckit-clarify/SKILL.md
├── speckit-plan/SKILL.md
├── speckit-tasks/SKILL.md
├── speckit-implement/SKILL.md
├── speckit-analyze/SKILL.md            # optional
├── speckit-checklist/SKILL.md          # optional
└── speckit-taskstoissues/SKILL.md      # optional

specs/                                  # one folder per feature (003, 005, 006 already exist)
CLAUDE.md                               # day-to-day conventions; must stay consistent with the constitution
```

**Structure Decision**: Tooling layer only. The feature lives entirely under `.specify/` and
`.claude/skills/`, with per-feature output under `specs/`. No `app/`, `hooks/`, `store/`,
`services/`, `api/`, or `lib/` paths are modified by this feature — those are the targets the
*generated* plans will touch in later features.

## Migration Mapping (legacy tooling → V2 Spec Kit)

There is no legacy *runtime* code to migrate here; the migration is in **process and source of
truth**, from ad-hoc/Redux-era conventions to the spec-driven flow.

| Legacy practice (bare-RN era) | V2 Spec Kit mechanism | Where it lives |
|-------------------------------|-----------------------|----------------|
| Ad-hoc feature kickoff, no written spec | `/speckit-specify` creates `specs/NNN-name/spec.md` from `spec-template.md` | `.claude/skills/speckit-specify/SKILL.md`, `create-new-feature.sh` |
| Manual, inconsistent branch/folder naming | `create-new-feature.sh` computes next 3-digit number across folders + branches, slugifies name, optionally creates branch | `.specify/scripts/bash/create-new-feature.sh` |
| Architecture decisions scattered / tribal knowledge | Single authoritative `constitution.md` (v1.0.0) checked by every plan | `.specify/memory/constitution.md`, `speckit-plan` constitution-check |
| No design step before coding | `/speckit-plan` → `setup-plan.sh` copies `plan-template.md`, runs Constitution Check | `setup-plan.sh`, `.claude/skills/speckit-plan/SKILL.md` |
| Untracked, unordered work items | `/speckit-tasks` → `setup-tasks.sh` validates spec+plan then emits story-grouped `tasks.md` | `setup-tasks.sh`, `.claude/skills/speckit-tasks/SKILL.md` |
| No review gates between phases | Bundled workflow with explicit approve/reject gates after spec and after plan | `.specify/workflows/speckit/workflow.yml` |

### Key tooling behaviors verified against the installed scripts

- **Numbering**: `create-new-feature.sh::check_existing_branches` takes the max of the highest
  number found in `specs/*` (`get_highest_from_specs`) and the highest from local + remote git
  branches (`get_highest_from_branches`, `get_highest_from_remote_refs`), then `+1`, formatted
  with `printf "%03d"` and forced base-10 (`10#$BRANCH_NUMBER`) to avoid octal bugs. This makes
  this feature `002` (after scaffold `001`), independent of the existing higher folders.
- **Slugging**: `generate_branch_name` lowercases, strips a stop-word list (the, to, for, add,
  get, set, ...), drops sub-3-char non-acronym tokens, and joins the first 3–4 with hyphens.
- **Sequential vs timestamp**: driven by `init-options.json::branch_numbering: "sequential"`.
- **Graceful git degradation**: when `has_git` is false, the script skips branch creation with
  a warning and still creates the folder + `spec.md` (satisfies FR-010).
- **Feature pinning**: the specify command writes `.specify/feature.json` so `setup-plan.sh`
  and `setup-tasks.sh` resolve the feature dir via `feature_json_matches_feature_dir` even when
  the current git branch name differs.
- **Prerequisite gating**: `setup-tasks.sh` hard-fails if `plan.md` or `spec.md` is missing
  (satisfies FR-004/FR-013); `setup-plan.sh` requires a feature dir/spec context.
- **Template resolution**: scripts call `resolve_template` (in `common.sh`) so a missing
  template surfaces a clear error rather than emitting an empty artifact (satisfies the missing-
  template edge case and FR-006/FR-014).
- **No extension hooks installed**: `.specify/extensions.yml` does not exist, so branch creation
  is driven directly by `create-new-feature.sh` (not an automatic `before_specify` hook).

## Notes / Out of Scope

- This plan does not modify the constitution; amendments follow `/speckit-constitution` and bump
  the version in `.specify/memory/constitution.md`.
- Authoring the actual later features (state+storage, navigation shell, auth, chat) is out of
  scope — those are separate numbered specs that consume this tooling.
