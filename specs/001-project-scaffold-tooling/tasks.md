---
description: "Task list for 001-project-scaffold-tooling"
---

# Tasks: Project Scaffold & Tooling

**Input**: Design documents from `/specs/001-project-scaffold-tooling/`

**Prerequisites**: plan.md (required), spec.md (required for user stories)

**Tests**: No automated tests in this feature. Verification is the lint + format +
type-check quality gate (US2). Do not add test tasks.

**Organization**: Tasks are grouped by user story so each story can be delivered and
verified independently. All paths are repo-root-relative to
`/Users/chianh/Documents/Workspaces/kiddihub-v2`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 (launch shell), US2 (quality gate), US3 (fail-fast config)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish the Expo project identity, entry point, and base configs every
story depends on.

- [ ] T001 Confirm `package.json` declares `"main": "expo-router/entry"`, `engines.node >=20`, and scripts `start` (`expo start --dev-client`), `ios`/`android` (`expo run:*`), `prebuild`, `lint`, `format`, `typecheck`; ensure SDK 54 / RN 0.81.5 / React 19.1 deps resolve (`package.json`).
- [ ] T002 Verify `babel.config.js` uses `babel-preset-expo` with `react-native-worklets/plugin` LAST, and `metro.config.js` returns the Expo default config.
- [ ] T003 [P] Verify `.gitignore` excludes `/ios`, `/android`, `.expo/`, `expo-env.d.ts`, `.env`, `.env.local` (native folders are prebuild-generated).
- [ ] T004 Install dependencies and run `npx expo prebuild` to generate `ios/` and `android/` from `app.config.ts`; confirm bundle/package id `com.kiddihub`.

**Checkpoint**: Project installs and native projects generate cleanly.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Wiring that ALL user stories rely on — app config, TypeScript paths, theme
tokens, and the root layout shell.

**⚠️ CRITICAL**: No user story work can complete until this phase is done.

- [ ] T005 Confirm `app.config.ts`: name `KiddiHub`, slug/scheme `kiddihub`, `newArchEnabled: true`, `experiments.typedRoutes: true`, iOS `bundleIdentifier`/Android `package` = `com.kiddihub`, plugin list includes `expo-router`, `expo-font`, `expo-localization`, `expo-splash-screen` (+ native plugins for later specs).
- [ ] T006 Confirm `tsconfig.json` extends `expo/tsconfig.base`, sets `strict: true`, `noUncheckedIndexedAccess: true`, and `paths { "@/*": ["./*"] }`; confirm `.expo/types` is included for typed routes.
- [ ] T007 [P] Confirm `constants/colors.ts` exposes brand tokens (`primary #18AD4A`, `background`, `surface`, …) as the single color source.
- [ ] T008 Confirm `app/_layout.tsx` root `Stack` mounts `PaperProvider` (theme from `@/lib/paper-theme`), `QueryClientProvider`, SafeArea/Gesture/Keyboard providers, side-effect-imports `@/lib/i18n`, calls `SplashScreen.preventAutoHideAsync()`, and hides the splash only once startup state is ready.

**Checkpoint**: Foundation ready — user stories can proceed.

---

## Phase 3: User Story 1 - Developer launches the app shell (Priority: P1) 🎯 MVP

**Goal**: A themed, localized, routed placeholder home runs on iOS and Android.

**Independent Test**: Run install → `expo prebuild` → `expo run:ios` and `expo run:android`; see the placeholder home styled with `#18AD4A` + Nunito and localized to the device language.

- [ ] T009 [P] [US1] Place the Nunito font files in `assets/fonts/` (at least `Nunito-Regular.ttf` and `Nunito-Medium.ttf` used by the theme) and remove the placeholder README requirement; ensure `expo-font` plugin (in `app.config.ts`) bundles them.
- [ ] T010 [US1] Create `hooks/useAppFonts.ts` using `expo-font` to load the Nunito family and return a `loaded` flag (used to gate splash / theme application).
- [ ] T011 [US1] Wire `hooks/useAppFonts.ts` into `app/_layout.tsx` so the splash stays visible until fonts (and existing hydration state) are ready, then `SplashScreen.hideAsync()` — no unstyled-text flash.
- [ ] T012 [P] [US1] Confirm `lib/paper-theme.ts` builds `MD3LightTheme` with `roundness: 30`, `colors.primary = colors.primary` (`#18AD4A`), and `configureFonts` using the Nunito family.
- [ ] T013 [US1] Implement the placeholder landing at `app/(app)/home.tsx` rendering a localized greeting in a Paper-themed surface (a featureless placeholder; defer role redirect logic to the navigation spec) so US1 is demonstrable standalone.
- [ ] T014 [P] [US1] Confirm `lib/i18n.ts` initializes i18next with `vi`/`en` from `locales/translations/`, picks the device locale via `expo-localization` `getLocales()`, and falls back to `vi`; ensure `locales/translations/vi.json` and `en.json` contain the home greeting key used by T013.
- [ ] T015 [US1] Verify the `@/*` alias resolves at runtime by launching the shell (imports like `@/lib/paper-theme`, `@/lib/i18n` load without resolution errors) on both platforms.

**Checkpoint**: Placeholder home runs and is correctly themed + localized on iOS and Android.

---

## Phase 4: User Story 2 - Automated quality gate (Priority: P2)

**Goal**: Lint, format, and strict type-check pass on the scaffold and fail on violations, runnable in CI.

**Independent Test**: Run `npm run lint`, `npm run typecheck`, and `prettier --check`; all pass. Introduce a style/type error and confirm the matching command exits non-zero.

- [ ] T016 [P] [US2] Confirm `eslint.config.js` is ESLint 9 flat config composing `eslint-config-expo/flat` + `eslint-config-prettier`, ignoring `dist/*`, `ios/*`, `android/*`, `.expo/*`, `node_modules/*`.
- [ ] T017 [P] [US2] Confirm `.prettierrc` enforces `semi`, `singleQuote`, `trailingComma: "all"`, `printWidth: 100`, `tabWidth: 2`; run `npm run format` once so the whole scaffold is consistent.
- [ ] T018 [US2] Run `npm run lint` and `npm run typecheck` on the committed scaffold and fix any reported issues until both are clean (strict mode, `noUncheckedIndexedAccess`).
- [ ] T019 [US2] Add `.github/workflows/ci.yml` that, on push and pull_request, installs deps and runs `npm run lint` and `npm run typecheck`, failing the job on any error.
- [ ] T020 [US2] Verify the gate fails loudly: temporarily introduce a formatting violation and a type error, confirm `prettier --check` and `tsc --noEmit` each exit non-zero, then revert.

**Checkpoint**: Quality gate is green on the scaffold and enforced in CI.

---

## Phase 5: User Story 3 - Fail fast on missing/invalid config (Priority: P3)

**Goal**: Startup aborts with a clear, named error when required config is missing or malformed.

**Independent Test**: Unset/corrupt a required `EXPO_PUBLIC_*` value, start the app, confirm boot aborts naming the offender; restore and confirm clean boot.

- [ ] T021 [US3] Confirm `lib/env.ts` defines a zod schema requiring `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_NOTI_URL` as valid URLs and an optional `EXPO_PUBLIC_CONSULTANT_IDS` (default `''`, parsed into a trimmed string array), using `safeParse` and throwing a readable error on failure.
- [ ] T022 [US3] Confirm `lib/env.ts` is the ONLY module reading `process.env`/URLs (grep the repo for `process.env` and hard-coded base URLs outside `lib/env.ts`; expect zero matches).
- [ ] T023 [US3] Confirm `.env.example` documents all three keys with representative values and a note that they are public/bundle-inlined (not secret).
- [ ] T024 [US3] Manually verify fail-fast: remove `EXPO_PUBLIC_API_URL`, start the app, observe the boot-time throw naming the missing value; provide a non-URL value and observe a validation error; restore valid values and confirm a clean boot to the home screen.

**Checkpoint**: Invalid config aborts boot with a named error; valid config boots cleanly.

---

## Phase 6: Polish & Cross-Cutting

**Purpose**: Final verification across stories.

- [ ] T025 [P] Update `CLAUDE.md` / repo README with the run instructions used in US1 (install → prebuild → run on iOS+Android, dev-client only — never Expo Go).
- [ ] T026 Full clean-machine dry run: fresh `node_modules`, `expo prebuild`, run on both platforms, then `lint` + `typecheck` + `format --check` — confirm SC-001..SC-007.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories.
- **User Stories (Phases 3–5)**: All depend on Foundational. US1 → US2 → US3 by priority,
  but US2 and US3 are independently testable and can be parallelized after Phase 2.
- **Polish (Phase 6)**: Depends on the desired user stories being complete.

### User Story Dependencies

- **US1 (P1)**: After Phase 2; the MVP — delivers a runnable themed/localized shell.
- **US2 (P2)**: After Phase 2; independent of US1 runtime (operates on source/tooling).
- **US3 (P3)**: After Phase 2; independent — exercises `lib/env.ts` boot behavior.

### Within Each User Story

- Font assets (T009) before the font hook (T010) before splash wiring (T011).
- Theme/i18n confirmation (T012, T014) before/with the placeholder screen (T013).

### Parallel Opportunities

- T003 with T001/T002 (different files).
- T007 alongside T005/T006.
- Within US1: T009, T012, T014 are [P] (different files); T010→T011 and T013 follow.
- Within US2: T016 and T017 are [P].
- US2 and US3 can be developed in parallel by different developers after Phase 2.

---

## Implementation Strategy

### MVP First (US1)

1. Phase 1 Setup → 2. Phase 2 Foundational → 3. Phase 3 US1 →
4. STOP and VALIDATE: themed, localized placeholder home runs on iOS + Android →
5. Demo the shell.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. US1 → runnable shell (MVP) → demo.
3. US2 → quality gate green + CI → demo.
4. US3 → fail-fast config → demo.

---

## Notes

- [P] = different files, no dependencies.
- Native `ios/`/`android/` are generated by `expo prebuild` and git-ignored — never commit
  them, never run in Expo Go (dev-client only).
- Several Phase 1/2 tasks are "confirm/verify" because the scaffold files already exist;
  treat any deviation from the described state as a fix-it task.
- All store/query/service hooks referenced by `app/_layout.tsx` are owned by later specs;
  this feature only ensures their imports resolve and the shell boots.
