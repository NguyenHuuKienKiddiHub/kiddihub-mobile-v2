# Feature Specification: Project Scaffold & Tooling

**Feature Branch**: `001-project-scaffold-tooling`

**Created**: 2026-05-29

**Status**: Draft

**Input**: Foundation feature — a runnable app shell (TypeScript strict, lint/format, validated config, fonts/theme/i18n) with NO product features yet.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Developer launches the app shell on a device (Priority: P1)

A developer clones the repository, installs dependencies, generates the native projects, and launches the app on both an iOS and an Android device/simulator. The app boots and displays a routed placeholder home screen, themed and localized, with no product features present.

**Why this priority**: Nothing else in the migration can be built or demonstrated until the team can run a themed, routed shell on both platforms. This is the minimum viable foundation every later feature depends on.

**Independent Test**: Follow the documented install → generate-native → launch steps on a clean machine for iOS and Android; observe a placeholder home screen rendered with the brand color, brand fonts, and a localized greeting. No login, chat, call, or notification behavior is expected.

**Acceptance Scenarios**:

1. **Given** a clean checkout with valid configuration present, **When** the developer runs the documented install and launch steps for iOS, **Then** a custom development build installs and the app opens to a placeholder home screen styled with the brand primary color and brand fonts.
2. **Given** the same checkout, **When** the developer runs the documented launch steps for Android, **Then** the app opens to the identical placeholder home screen with consistent styling.
3. **Given** the running app on a device whose language is Vietnamese, **When** the home screen renders, **Then** all visible text appears in Vietnamese; **And** on an English-language device the same screen appears in English.
4. **Given** any source file in the project, **When** it imports another module using the project-root alias (e.g. `@/...`), **Then** the import resolves without configuration errors at edit time and at runtime.

---

### User Story 2 - Automated quality gate on every change (Priority: P2)

A developer (or continuous integration) runs the project's quality checks. The codebase is linted, formatted consistently, and type-checked, and the checks pass on the committed scaffold and fail loudly on violations.

**Why this priority**: Consistent style and a strict type gate prevent the class of bugs the legacy app accumulated. It is highly valuable but the shell can already run (US1) without it, so it is P2.

**Independent Test**: Run the lint, format-check, and type-check commands on the committed scaffold and confirm they all pass; introduce a deliberate style or type error and confirm the relevant command fails with a clear message.

**Acceptance Scenarios**:

1. **Given** the committed scaffold, **When** the lint command runs, **Then** it completes with no errors.
2. **Given** the committed scaffold, **When** the type-check command runs in strict mode, **Then** it reports zero type errors.
3. **Given** a file edited to introduce inconsistent formatting, **When** the format check runs, **Then** it flags the file as not matching the agreed style (semicolons, single quotes, trailing commas, 100-column width).
4. **Given** a file that uses an untyped escape hatch without justification, **When** the type/lint checks run, **Then** the violation is surfaced.

---

### User Story 3 - Fail fast on missing or invalid configuration (Priority: P3)

A developer launches the app without required runtime configuration, or with a malformed value. Instead of crashing deep inside an unrelated request later, the app refuses to start and reports exactly which configuration value is missing or invalid.

**Why this priority**: It greatly reduces onboarding and debugging friction, but it is a robustness enhancement on top of an already-running shell, so it is P3.

**Independent Test**: Remove or corrupt a required configuration value, launch the app, and confirm startup aborts with a message naming the offending value; restore the value and confirm a clean boot.

**Acceptance Scenarios**:

1. **Given** a required configuration value is absent, **When** the app starts, **Then** startup halts immediately with an error that names the missing value.
2. **Given** a required URL configuration value is present but not a valid URL, **When** the app starts, **Then** startup halts immediately with an error identifying the invalid value.
3. **Given** all required configuration values are present and valid, **When** the app starts, **Then** it boots to the placeholder home screen with no configuration error.
4. **Given** the optional consultant-identifier list is empty or omitted, **When** the app starts, **Then** it boots normally treating the list as empty.

---

### Edge Cases

- What happens when the device language is neither Vietnamese nor English? The app falls back to Vietnamese.
- What happens when a brand font asset fails to load or is still loading? The shell must not show unstyled flashing text indefinitely; it withholds the UI until fonts and required startup state are ready, then reveals the themed screen.
- What happens on a device set to dark mode? The shell adapts its appearance automatically rather than forcing a single mode.
- What happens if a developer tries to run the app in a generic preview/sandbox host instead of a custom development build? It is unsupported; the app requires a custom build because of its native modules.
- What happens when only one of the two required URLs is provided? Startup fails fast and names the missing one (US3).
- What happens to an in-progress edit that violates style/types? The quality gate fails before the change can be considered done (US2).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The application MUST boot to a routed placeholder home screen on both iOS and Android, with no product features (no login, chat, call, or notifications) present.
- **FR-002**: Navigation MUST be expressed through file-based routes so that the placeholder home is reached as a defined route rather than an ad-hoc mounted component.
- **FR-003**: Source modules MUST be able to import one another via a project-root path alias (`@/*`) that resolves at both type-check time and runtime.
- **FR-004**: The application MUST read all runtime configuration through a single validated configuration boundary; no other code reads raw environment values or hard-codes service URLs.
- **FR-005**: The configuration boundary MUST require a main API base URL and a realtime/notification base URL, each validated as a well-formed URL, and MUST accept an optional comma-separated list of consultant identifiers (defaulting to empty).
- **FR-006**: When any required configuration value is missing or invalid, the application MUST abort startup immediately with a human-readable error that identifies the offending value, rather than failing later inside an unrelated operation.
- **FR-007**: The application MUST load the brand font family (Nunito, including regular and medium weights used by the theme) before revealing the themed UI.
- **FR-008**: The application MUST apply a Material Design 3 light theme using the brand primary color `#18AD4A`, a corner roundness of 30, and the brand font family, adapting to the device's light/dark appearance setting.
- **FR-009**: The application MUST initialize internationalization with Vietnamese and English resource bundles, choose the initial language from the device locale, and fall back to Vietnamese when the device language is unsupported.
- **FR-010**: The application MUST enable the modern React Native runtime architecture (New Architecture) for both platforms.
- **FR-011**: Native platform projects MUST be generated from declarative configuration (not hand-edited and committed), and the app MUST run only as a custom development build, never in a generic preview host.
- **FR-012**: The repository MUST provide commands to lint, format, and strictly type-check the codebase, and the committed scaffold MUST pass all three.
- **FR-013**: Linting and type-checking MUST be runnable in an automated continuous-integration context and MUST fail the run when violations are present.
- **FR-014**: Code formatting MUST be enforced to a single agreed style: semicolons, single quotes, trailing commas everywhere, and a 100-column print width.
- **FR-015**: TypeScript MUST run in strict mode; use of an untyped escape hatch MUST require an inline justification.
- **FR-016**: The application's bundle/package identity MUST be `com.kiddihub` on both platforms and present a `KiddiHub` display name.
- **FR-017**: A startup splash MUST remain visible until fonts and required startup state are ready, then hide to reveal the themed home screen (no unstyled flash).

### Key Entities *(include if feature involves data)*

- **Runtime Configuration**: The validated set of values the app needs to start — a main API base URL, a realtime/notification base URL (both required, URL-shaped), and an optional list of consultant identifiers (defaulting to empty). It is the single source of truth for these values and gates startup.
- **Localization Resource Bundle**: A per-language set of translatable strings (Vietnamese, English) selected by device locale with a Vietnamese fallback.
- **Theme Tokens**: The brand design constants the shell renders with — primary color, corner roundness, font family, surface/background colors.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer following the documented steps on a clean machine can reach a running placeholder home screen on iOS AND Android in a single sitting (under ~30 minutes excluding native build/download time).
- **SC-002**: The placeholder home screen renders with the brand primary color, brand fonts, and a locale-correct greeting on 100% of supported-language devices (Vietnamese, English), with unsupported languages falling back to Vietnamese.
- **SC-003**: Running the lint, format-check, and strict type-check on the committed scaffold yields zero errors across all three.
- **SC-004**: A deliberately introduced style violation or type error is caught by the corresponding check 100% of the time (the check exits non-zero).
- **SC-005**: Launching with any required configuration value missing or malformed aborts startup before the home screen renders and names the offending value 100% of the time; a fully valid configuration always boots cleanly.
- **SC-006**: No source module outside the configuration boundary references raw environment values or hard-coded service URLs (verifiable by search: zero occurrences).
- **SC-007**: The same scaffold builds and runs as a custom development build on both platforms; it is never required to run in a generic preview host.

## Assumptions

- Developers have a working native build toolchain for the platform they target (current Xcode for iOS, Android SDK/JDK for Android) and at least one device or simulator/emulator.
- The brand font files (Nunito family) are available in the repository's asset folder and are licensed for bundling.
- The placeholder home screen is intentionally featureless; role-based redirects, authentication, and all product flows are delivered by later feature specs and are out of scope here.
- The two service URLs and consultant-identifier list shipped in the example configuration are representative defaults; real values are supplied per environment.
- Web is explicitly out of scope; only iOS and Android are targeted.
- Native project folders are generated artifacts and are not the source of truth (they are regenerated from declarative configuration and excluded from version control).
- Automated tests are not required for this foundation feature; the quality gate (lint, format, type-check) is the verification mechanism.
