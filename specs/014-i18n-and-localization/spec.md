# Feature Specification: i18n & Localization

**Feature Branch**: `014-i18n-and-localization`

**Created**: 2026-05-29

**Status**: Draft

**Input**: User description: "Translation coverage (vi/en) + device-locale default + runtime switch (cross-cutting tracking spec)."

## User Scenarios & Testing *(mandatory)*

This is a cross-cutting tracking feature: it owns *how* the app picks, switches, and
remembers a language, and *that* every user-facing string is translatable. It does
not own any one screen. Concrete string coverage is delivered incrementally as each
feature lands and is audited against this spec. The three journeys below are each an
independently shippable slice.

### User Story 1 - The app speaks my language out of the box (Priority: P1)

A first-time user installs the app on a phone set to Vietnamese (or English) and
opens it. Without touching any setting, the welcome and login screens already appear
in their phone's language. A user on a phone set to a language the app does not
support (e.g. French) still gets a fully readable app rather than blanks or key
names.

**Why this priority**: First impression. Most users never open language settings; if
the app guesses wrong (or shows raw keys) on first launch it feels broken. This slice
delivers a usable localized app on its own with zero user action.

**Independent Test**: Set the device to Vietnamese, fresh-install, launch — confirm UI
is Vietnamese. Repeat with the device set to English — confirm English. Repeat with the
device set to an unsupported language — confirm the UI falls back to Vietnamese and no
raw keys or blanks appear.

**Acceptance Scenarios**:

1. **Given** a freshly installed app and a device set to Vietnamese, **When** the app first launches, **Then** all user-facing text is shown in Vietnamese with no user action.
2. **Given** a freshly installed app and a device set to English, **When** the app first launches, **Then** all user-facing text is shown in English.
3. **Given** a device set to an unsupported language, **When** the app launches, **Then** the interface is shown in Vietnamese (the default) and never shows raw translation keys or empty strings.

---

### User Story 2 - I can switch language and it sticks (Priority: P2)

A user opens the language selector, changes from Vietnamese to English (or back), and
the entire interface updates immediately. The next time they open the app — even after
fully closing it — it is still in the language they chose, regardless of the device
language.

**Why this priority**: Bilingual users and consultants serving mixed audiences need
control. It builds on Story 1 (a working language layer must exist first) and turns a
one-time guess into a durable, user-owned choice.

**Independent Test**: From a running app, change the language in the selector and confirm
the visible screen re-renders in the new language without a restart. Fully terminate and
relaunch; confirm the chosen language persists and overrides the device language.

**Acceptance Scenarios**:

1. **Given** the app is showing Vietnamese, **When** the user selects English in the language selector, **Then** the currently visible screen updates to English without an app restart.
2. **Given** the user previously chose English, **When** they fully close and relaunch the app, **Then** the app opens in English even though the device language is Vietnamese.
3. **Given** the user has an explicit saved choice, **When** the device language later changes, **Then** the saved choice still wins and the app does not silently revert to the device language.
4. **Given** the language selector is open, **When** it is shown, **Then** the currently active language is clearly indicated.

---

### User Story 3 - Every screen is fully translated (Priority: P3)

As each feature ships (chat, calls, inbox, profile, reports, notifications), every
word a user can see in it exists in both Vietnamese and English. A user who has chosen
one language never encounters a stray phrase in the other language, a raw key, or a
blank where text should be.

**Why this priority**: Completeness and polish. It is an ongoing audit obligation
rather than a one-time build, so it ranks below the mechanism (Stories 1 and 2). It
depends on those because there is nothing to audit until the switch and default exist.

**Independent Test**: Pick any shipped screen, switch the app to each supported language,
and confirm every visible string is correctly translated with no missing entries, raw
keys, or untranslated leftovers from the other language.

**Acceptance Scenarios**:

1. **Given** any shipped screen, **When** it is viewed in Vietnamese, **Then** every user-facing string is present and in Vietnamese.
2. **Given** the same screen, **When** it is viewed in English, **Then** every user-facing string is present and in English.
3. **Given** a string that is defined for one language but missing for the other, **When** that string is reached, **Then** the app shows the default-language text rather than a raw key or a blank.
4. **Given** a string that takes a dynamic value (e.g. a name or a count), **When** it is rendered in either language, **Then** the value is inserted correctly within the localized sentence.

### Edge Cases

- What happens when the device reports a region-qualified locale (e.g. `en-US`, `vi-VN`)? The base language part MUST be used so the correct supported language is matched.
- What happens when the device reports no locale or an empty list? The app MUST fall back to the default language (Vietnamese) without crashing.
- What happens when the persisted language preference is corrupt or unreadable? The app MUST ignore it and fall back to device-detection, then to the default.
- What happens when a translation key is missing in the active language but present in the default? The default-language text MUST be shown.
- What happens when a key is missing in *both* languages? The app MUST NOT show a raw key or blank to the user; this is treated as a coverage defect to be fixed.
- What happens to text that is currently visible at the moment the language is switched? It MUST re-render in the new language without requiring navigation away and back.
- What happens in a headless/background launch (push/VoIP wake-up) with no UI mounted? Language selection MUST NOT crash; any text produced in that context (if any) uses the resolved language without requiring a component tree.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support exactly two interface languages, Vietnamese and English, with Vietnamese as the default and fallback.
- **FR-002**: On first launch with no saved preference, the system MUST detect the device's language and use it if it is one of the supported languages.
- **FR-003**: When the detected device language is region-qualified, the system MUST match on the base language (e.g. `en-US` → English).
- **FR-004**: When the device language is not supported (or cannot be detected), the system MUST use the default language (Vietnamese).
- **FR-005**: Users MUST be able to change the interface language at runtime from a language selector.
- **FR-006**: A runtime language change MUST update all currently visible user-facing text without requiring an app restart.
- **FR-007**: The chosen language MUST persist across full app restarts, including OS-killed relaunches.
- **FR-008**: An explicit saved language choice MUST take precedence over the device language on every subsequent launch.
- **FR-009**: The language selector MUST clearly indicate which language is currently active.
- **FR-010**: All user-facing strings MUST be sourced from translation resources rather than hard-coded in screens, so they are translatable.
- **FR-011**: Each user-facing string MUST be defined in both supported languages; when a string is missing in the active language, the system MUST show the default-language text instead of a raw key or blank.
- **FR-012**: The system MUST support inserting dynamic values (names, counts, etc.) into localized text in both languages.
- **FR-013**: A corrupt, missing, or unreadable saved language preference MUST degrade gracefully (treated as absent) and MUST NOT crash the app.
- **FR-014**: Translation coverage MUST be auditable per feature so that as new screens land, their strings are verified present in both languages before the feature is considered complete.

### Key Entities *(include if feature involves data)*

- **Language Preference**: The user's chosen interface language (Vietnamese or English). Durable across restarts. Absent until the user makes an explicit choice, at which point it overrides device detection.
- **Supported Language**: The fixed set of languages the app ships (Vietnamese, English), with one designated as default/fallback (Vietnamese).
- **Translation Resource**: The collection of user-facing strings for one language, organized by feature area (e.g. welcome, login, errors, language selector, and per-feature namespaces added as features land). Each language has a parallel resource; strings may carry placeholders for dynamic values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a fresh install, 100% of launches on a Vietnamese or English device show the UI in that device language with zero user action.
- **SC-002**: On a device set to an unsupported language, 100% of launches show the default language with zero raw keys or blank strings.
- **SC-003**: A runtime language switch updates the visible screen in under 1 second and with no app restart, in 100% of cases.
- **SC-004**: An explicit language choice persists and overrides device language across 100% of restarts.
- **SC-005**: For every shipped screen audited, 100% of user-facing strings are present and correct in both Vietnamese and English (0 missing keys, 0 raw keys, 0 cross-language leftovers).
- **SC-006**: Strings with dynamic values render the value correctly inside the localized sentence in both languages in 100% of audited cases.
- **SC-007**: Corrupt or missing language preferences cause 0 launch crashes attributable to locale resolution.

## Assumptions

- The legacy app already proved the vi/en model, device-locale detection, persisted preference, and a runtime switch; this feature carries those behaviors forward (changing only the default/fallback from English to Vietnamese to match the primary audience).
- The legacy translation files seed initial coverage (welcome, login, errors, language selector); the bulk of strings are added incrementally as each feature spec lands, and this spec is the standing audit obligation for that growth.
- The persistence mechanism and the client-state store for the language preference are provided by the State & Storage Foundation (specs/003); this feature consumes them rather than redefining them.
- The visual language-selector UI (where it appears, styling) is owned by the screens that embed it (e.g. login/profile); this feature owns only the selection behavior and resources, not the selector's layout.
- The target is native iOS and Android only; no web localization concerns apply.
- Right-to-left languages, pluralization rules beyond simple value insertion, and date/number/currency locale formatting are out of scope for v1 (both supported languages are left-to-right).
- Translating server-provided content (e.g. message bodies, school names returned by the backend) is out of scope; this feature localizes only app-authored UI strings.
