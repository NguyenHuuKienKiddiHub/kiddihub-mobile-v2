# Implementation Plan: i18n & Localization

**Branch**: `014-i18n-and-localization` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/014-i18n-and-localization/spec.md`

## Summary

Port the legacy i18n layer (`i18next` + `react-i18next`, vi/en) onto the V2 stack and
turn it into a standing cross-cutting tracking spec. Three things are owned here: (1)
**device-locale default** via `expo-localization`'s `getLocales()` — replacing
`react-native-localize` — resolving the base language and falling back to Vietnamese;
(2) **a persisted runtime switch** driven by the existing `store/language.store.ts`
Zustand store (persisted via `platformStorage`), whose `setLanguage` calls
`i18n.changeLanguage` and writes the preference; (3) **string coverage** in
`locales/translations/{vi,en}.json`, audited per feature as screens land.

The core wiring already exists in the scaffold (`lib/i18n.ts`,
`store/language.store.ts`, both translation JSON files). This plan documents the
design they implement, the legacy→V2 mapping, the one behavioral change (default
flips English→Vietnamese), and the small remaining work: hydration ordering so a
persisted choice wins over device detection, a `useLanguage()` selector hook for
screens, and the per-feature coverage audit process.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict`), React 19, React Native 0.81.x, Expo SDK 54 (New Architecture ON).

**Primary Dependencies**: `i18next` + `react-i18next` (translation engine + `useTranslation` hook); `expo-localization` (`getLocales()` for device default — replaces `react-native-localize`); `zustand` + `zustand/middleware` persist (the language store); `@react-native-async-storage/async-storage` behind `shared/platform/storage` (preference persistence); `expo-router` (`app/_layout.tsx` mount point that imports `lib/i18n` for boot-time init).

**Storage**: AsyncStorage via the `PlatformStorage` abstraction, persist key `kiddihub-language` (already set in `store/language.store.ts`). Legacy used a raw `app_language` AsyncStorage key; that key is not migrated (no in-place upgrade needed — fresh V2 install).

**Testing**: Optional. Unit-level checks for base-language resolution (`en-US`→`en`, unsupported→`vi`), persist/rehydrate precedence (saved choice overrides device), and a missing-key fallback returning default-language text. Jest with a mocked `getLocales()` and `platformStorage`. A lightweight key-parity check (vi.json vs en.json have identical key sets) can back the FR-014 audit.

**Target Platform**: Native iOS + Android only (no web). Dev-client builds via `expo prebuild`; never Expo Go.

**Project Type**: Mobile app (Expo Router) — single app tree, no separate backend in this repo.

**Performance Goals**: Boot-time language resolution is synchronous from `getLocales()` and does not block first paint; a runtime switch re-renders subscribed text in under 1s (SC-003) via `react-i18next` re-render on `changeLanguage`.

**Constraints**: User-facing strings come from translation resources, not literals (FR-010). No `process.env`/hard-coded copy at call sites. `expo-localization` is an Expo module already available in the SDK (no config plugin / native folder edits needed — Principle V N/A). `any` requires inline justification.

**Scale/Scope**: 2 languages, 1 i18n instance (`lib/i18n.ts`), 1 persisted store (`store/language.store.ts`), 2 translation files, 1 selector hook. Initial seeded coverage = 4 namespaces (welcome, login, errors, languageSelector); coverage grows monotonically per feature.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server State vs Client State Are Separate (NON-NEGOTIABLE)** — PASS. The language preference is pure client/UI state and lives ONLY in `store/language.store.ts`. No server data is involved; translation resources are static bundled assets, not query cache. Nothing here touches React Query. (Translating server-provided content is explicitly out of scope per spec Assumptions.)
- **II. File-Based Routing via Expo Router** — PASS (N/A to navigation). No navigator trees, no route registry. `lib/i18n.ts` is imported once at the root `app/_layout.tsx` so the engine is initialized before any screen renders; the language selector is embedded in feature screens (login/profile), not a route.
- **III. Framework-Agnostic Singletons** — PASS. `lib/i18n.ts` exports a plain `i18n` singleton usable with no React in scope (`i18n.t(...)`, `i18n.changeLanguage(...)`), and `store/language.store.ts` is reachable via `useLanguageStore.getState()`. This means a headless push/VoIP launch can resolve a language without a component tree (spec edge case).
- **IV. Validated Config & Typed Boundaries** — PASS. Supported languages are a typed union `AppLanguage = 'vi' | 'en'` (already in the store). No `process.env` reads. Translation JSON is a typed import. No API boundary here, so no zod parsing is required; the supported-set membership check guards device input.
- **V. Native Modules Behind Config Plugins; Dev-Client Only** — PASS. `expo-localization` ships with the SDK and needs no custom config plugin or manual native edits; `react-native-localize` (the legacy bare-RN native module) is removed. No `ios/`/`android/` changes.

No violations. Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/014-i18n-and-localization/
├── plan.md              # This file
├── spec.md              # WHAT/WHY (already written)
└── tasks.md             # Phased task list (created by /speckit-tasks)
```

(No `research.md` / `data-model.md` / `contracts/` needed — the legacy→V2 mapping is
small and captured inline below; the engine and store already exist in the scaffold.)

### Source Code (repository root)

Files this feature owns (core already scaffolded — this plan finalizes/wires them and
defines the ongoing coverage process):

```text
lib/
└── i18n.ts                        # i18next instance; device default via expo-localization; fallbackLng 'vi'

store/
└── language.store.ts              # persisted AppLanguage ('vi'|'en'); setLanguage → i18n.changeLanguage + persist

locales/translations/
├── vi.json                        # Vietnamese resources (default/fallback) — grows per feature
└── en.json                        # English resources — grows per feature

hooks/
└── useLanguage.ts                 # selector hook: current language + switch (wraps useLanguageStore) — remaining work

app/
└── _layout.tsx                    # imports lib/i18n once at boot; orders store hydration before first paint (wiring)

components/   (per-feature, not owned here)
└── …                              # screens embed the language selector + consume useTranslation()
```

**Structure Decision**: Single Expo Router mobile app, repo-root layout (no `src/`).
The i18n engine (`lib/`), the preference store (`store/`), and the resources
(`locales/translations/`) sit at repo root under the `@/*` alias, matching the
established scaffold and specs/003.

## Migration Mapping (legacy → V2)

| Legacy (`mobileapp/src/locales` + `src/store`) | V2 target | Notes |
|---|---|---|
| `locales/index.ts` — `i18next.use(initReactI18next).init({ resources, lng, fallbackLng })` | `lib/i18n.ts` | Same engine + `initReactI18next`. `compatibilityJSON: 'v4'` and `react.useSuspense: false` are dropped (current `i18next`/RN defaults are fine); `interpolation.escapeValue: false` kept. **Behavioral change:** `fallbackLng` and default flip from `'en'` to `'vi'` to match the primary audience (FR-001/FR-004). |
| `locales/index.ts` — `RNLocalize.getLocales()[0].languageCode` | `lib/i18n.ts` — `getLocales()[0]?.languageCode` from `expo-localization` | `react-native-localize` removed (bare-RN native module) → `expo-localization` (SDK-bundled). Same "first locale's base language code" semantics; optional-chained with `?? 'vi'` for the empty-list edge case (FR-004). |
| `locales/index.ts` — `getStoredLanguage()` reading raw `AsyncStorage.getItem('app_language')` + `getStoredLanguage().then(changeLanguage)` on startup | `store/language.store.ts` `persist` (`name: 'kiddihub-language'`) + `onRehydrate` calling `i18n.changeLanguage` | Manual AsyncStorage read/parse and the imperative startup `.then()` are replaced by zustand `persist` rehydration. The raw `app_language` key is not migrated. **Remaining work:** on rehydrate, if a saved choice exists, call `i18n.changeLanguage(saved)` so FR-008 (saved choice beats device default) holds; otherwise leave the device-resolved `lng` from `lib/i18n.ts`. |
| `locales/index.ts` — `changeLanguage(language)` (calls `i18next.changeLanguage` + `AsyncStorage.setItem`) | `store/language.store.ts` `setLanguage(language)` (calls `i18n.changeLanguage` + `set({ language })`, persisted) | Single source of truth: the store action both flips the live engine and persists. The standalone exported `changeLanguage` helper is dropped; call sites use `useLanguageStore`/`useLanguage`. |
| `store/slices/languageSlice.ts` — RTK slice `{ currentLanguage }` + `changeLanguage` reducer wrapping `i18next.changeLanguage` | `store/language.store.ts` | Redux slice → Zustand store (per Principle I, this is client/UI state). `currentLanguage` → `language: AppLanguage`. The reducer's `i18next.changeLanguage(payload)` side effect is preserved inside `setLanguage`. |
| `locales/translations/vi.json`, `en.json` (welcome/login/errors/languageSelector namespaces) | `locales/translations/vi.json`, `en.json` | Copied as the initial seed (already present in scaffold). Structure (nested namespaces) preserved. Coverage grows per feature under this spec's audit (FR-014). |
| `screens/LoginScreen.tsx` — `import { changeLanguage } from '../locales'` + local `setLanguage` state + `handleLanguageChange` calling both; `components/shared/LanguageSelector.tsx` `useTranslation()` + `currentLanguage`/`onChangeLanguage` props | feature screens consuming `hooks/useLanguage.ts` + `react-i18next` `useTranslation()` | The dual local-state-plus-imperative-helper pattern collapses into one `useLanguage()` selector (reads `language`, exposes `setLanguage`). The selector component itself is re-built per its owning screen spec; this feature provides only the behavior hook and resources. |

## Remaining Wiring (not yet in scaffold)

1. **Boot init + hydration precedence** in `app/_layout.tsx`: import `@/lib/i18n`
   once so the engine initializes (device default applied) before first paint, and
   ensure `store/language.store.ts` rehydration runs an `onRehydrate` that, when a
   persisted `language` exists, calls `i18n.changeLanguage(saved)` so FR-008 holds.
   This is the one ordering subtlety: device default first, saved choice overrides.
2. **`hooks/useLanguage.ts`**: a thin selector exposing the current `language` and a
   `setLanguage(lang)` (delegating to the store) so screens (login, profile) have one
   ergonomic switch API instead of importing the store and the engine separately.
3. **Coverage audit hook (FR-014)**: a key-parity check that `vi.json` and `en.json`
   share an identical key set (script or unit test), run as features land so missing
   keys are caught before a feature is marked complete. This is the operational
   mechanism that keeps User Story 3 honest as the resources grow.
