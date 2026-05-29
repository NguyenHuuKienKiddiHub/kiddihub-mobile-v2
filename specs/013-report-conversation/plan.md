# Implementation Plan: Report a Conversation

**Branch**: `013-report-conversation` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/013-report-conversation/spec.md`

## Summary

Build the V2 "report a conversation" flow as a single Expo Router screen at
`app/(app)/report/[conversationId].tsx`. The screen is a `react-hook-form` form whose schema is a
`zod` resolver: a required `reason` (one of a fixed, predefined list) and an optional `note`
(trimmed, max length). The `conversationId` route param is read via `useLocalSearchParams` and
validated with zod before any submission. Submitting is a one-shot action with no server list to
read, so it lives in TanStack React Query as a `useMutation` (`hooks/useReportConversation`) over a
plain fetch function (`api/report.ts`) that calls the notification backend through the existing
`notiClient` (`baseURL = env.notiUrl`). Success shows a confirmation and navigates back via the
global `router`; failure surfaces an error while the form keeps its values for retry; the submit
control is disabled while no reason is chosen and while the mutation is pending. This replaces the
legacy `screens/ReportScreen.tsx` (React Navigation + `useState` + `Alert`) and the legacy
`api/services/reportService.ts` (`useReportConversationMutation`, an RTK Query endpoint injected on
`apiSlice` with `NOTI_URL` from `@env`).

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x

**Primary Dependencies**: Expo SDK 54 (dev-client, New Architecture), `expo-router` (typed routes,
`useLocalSearchParams`, global `router`), `react-hook-form` + `@hookform/resolvers/zod` + `zod`
(form state, validation, route-param + response boundary parsing), `@tanstack/react-query`
(`useMutation` — no list/query cache involved), `axios` (the `notiClient` against `env.notiUrl`),
`react-native-paper` (MD3, primary `#18AD4A`, Nunito — reason chips, note `TextInput`, submit
`Button`, in-progress + snackbar/dialog feedback), `i18next` (vi/en for reasons + all copy).

**Storage**: None persisted. The report is a one-shot mutation; React Query holds only transient
mutation state (`isPending`/`isError`/`isSuccess`). No Zustand store and no query cache entry is
created for reports (nothing to read back). The user session/token is read by the `notiClient`
request interceptor from `useAuthStore.getState()`.

**Testing**: Manual acceptance per spec scenarios on iOS + Android dev-client (submit with/without
note, blocked empty submit, forced failure + retry preserving values, double-tap → one report).
Unit-level checks for the zod form schema (reason required, note trim/max, whitespace→omitted) and
for the `conversationId` param schema.

**Target Platform**: iOS + Android only (no web)

**Project Type**: Mobile (Expo Router app + api/hooks layers in repo root)

**Performance Goals**: Form interactive immediately on open; full report flow completable in < 20s /
≤ 5 interactions (SC-001); submission feedback (success or error) shown promptly after the request
resolves.

**Constraints**: Exactly one outcome per submit — success or error, never both/neither (SC-005);
single report per submit even on rapid taps (SC-006, via pending-lock + disabled button); reason
required before any send (SC-003); values preserved on failure (SC-004); report always tied to the
opened `conversationId` (SC-002); no orphan reports when the param is missing/invalid.

**Scale/Scope**: One screen (the existing `app/(app)/report/[conversationId].tsx` placeholder), one
api fetch function (`api/report.ts`), one mutation hook (`hooks/useReportConversation.ts`), one
endpoint path correction in `api/endpoints.ts`, reason constants (`constants/report-reasons.ts`),
and i18n keys. No native modules, no new store, no socket, no list cache.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server state vs client state (NON-NEGOTIABLE)**: PASS. There is no server *list* to cache:
  reporting is a write-only `useMutation`. Transient mutation status lives in React Query; the
  form's editing state lives in `react-hook-form` (component-local UI state, not a server cache and
  not Zustand). No server data is mirrored into Zustand and no ephemeral UI state is placed in the
  query cache.
- **II. File-based routing via Expo Router**: PASS. The form is the file
  `app/(app)/report/[conversationId].tsx`; the `conversationId` is read via `useLocalSearchParams`
  and zod-validated because it drives behavior (the report target). Return-on-success uses the
  global `router` (`router.back()`), not a navigator object or stored nav ref.
- **III. Framework-agnostic singletons**: PASS / N/A. This feature touches none of the side-effectful
  singletons (`callService`, `incomingCallService`, `socketService`, `backgroundCallHandler`,
  `navigationTracker`); it is a screen + hook + api fetcher with no headless/background path.
- **IV. Validated config & typed boundaries**: PASS. The base URL comes from `env.notiUrl` via the
  shared `notiClient` — the legacy `NOTI_URL` import from `@env` and the inline template URL are
  removed. The route param, the request body, and the response are typed and parsed with zod at the
  boundary. `strict` is on; no `any` (the legacy `payload: any` and `mutation<any, …>` become typed).
- **V. Native modules behind config plugins; dev-client only**: PASS / N/A. No native module is added
  or touched.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/013-report-conversation/
├── plan.md              # This file (HOW)
└── spec.md              # WHAT/WHY
```

### Source Code (repository root)

```text
app/(app)/report/
└── [conversationId].tsx          # IMPLEMENT — report form (react-hook-form + zod); reads & validates
                                  #   conversationId param; reason chips + note input + submit; success/
                                  #   error feedback; router.back() on confirm (replaces placeholder)

api/
├── report.ts                     # ADD — reportConversation(notiClient) fetch fn + zod request/response
│                                 #   schemas (replaces api/services/reportService.ts RTK Query endpoint)
└── endpoints.ts                  # EDIT — replace placeholder report.create:'/reports' with the real noti
                                  #   path report.create(conversationId) => `/conversation/${id}/report`

hooks/
└── useReportConversation.ts      # ADD — useMutation wrapping api/report.ts; exposes mutate/isPending/
                                  #   isError; no query invalidation needed (no report list)

constants/
└── report-reasons.ts             # ADD — fixed reason list {id, labelKey} (port of legacy `options`)

locales/translations/
├── vi.json                       # EDIT — report.* keys (title, reason labels, note label/placeholder,
└── en.json                       #   validation, success, error) — vi mirrors legacy Vietnamese copy
```

**Structure Decision**: Mobile Expo Router project at repo root. This feature fills in the existing
`app/(app)/report/[conversationId].tsx` placeholder and adds a thin api fetcher, a mutation hook, the
reason constants, and i18n keys. It corrects the placeholder `endpoints.report` to the real noti
path used by the legacy service. It introduces no store, no list query, and no native code.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `screens/ReportScreen.tsx` (`useNavigation`/`useRoute`, `react-native-safe-area-context`) | `app/(app)/report/[conversationId].tsx` | File-based route; `route.params.conversationId` → `useLocalSearchParams<{ conversationId: string }>()`, zod-validated (Principle II). |
| `useState` `selectedId` / `description` / `isSubmitting` | `react-hook-form` `useForm` with `{ reason: number | null; note: string }` + `formState.isSubmitting`/`isValid` | Manual field state and the hand-rolled submit lock are replaced by RHF + the mutation's `isPending`; submit disabled when `!isValid \|\| isPending` (FR-004, FR-010, SC-006). |
| Inline validation `if (!selectedId) Alert(...)` + `if (!conversationId) Alert(...)` | zod resolver: `reason` required (enum/`refine` over reason ids), `conversationId` param schema (non-empty) checked on mount | Validation declared once in the schema rather than imperatively before send (FR-004, FR-005, FR-006). |
| `description.trim()` then conditionally add `note` to payload | zod `note` transform: `.trim()` → empty becomes `undefined` (omitted) + `.max(...)` | Whitespace-only note dropped; max length enforced as a blocking rule (FR-005, edge case). |
| `const options = [{id:1,'Số không tồn tại'},{id:2,'Số là quảng cáo'},{id:3,'Khác'}]` (hard-coded vi) | `constants/report-reasons.ts` `[{ id, labelKey }]` + i18n `report.reasons.*` (vi/en) | Reason ids preserved (1/2/3); labels localized instead of hard-coded Vietnamese (FR-002, FR-011). |
| `useReportConversationMutation()` (RTK Query, `apiSlice.injectEndpoints`) | `hooks/useReportConversation` = `useMutation({ mutationFn: reportConversation })` | RTK Query mutation → React Query mutation; no `invalidatesTags` needed (no report list to refresh). |
| `api/services/reportService.ts` `query: { url: \`${NOTI_URL}/conversation/${id}/report\`, method:'PUT', body:{reason,note} }` + `import { NOTI_URL } from '@env'` | `api/report.ts` `reportConversation({ conversationId, reason, note })` → `notiClient.put(endpoints.report.create(conversationId), { reason, note })` | Same backend contract (PUT, body `{reason, note}`); URL via `env.notiUrl`/`notiClient`, not `@env` (Principle IV). |
| `endpoints.report.create = '/reports'` (placeholder, does NOT match legacy) | `endpoints.report.create = (id) => \`/conversation/${id}/report\`` | Corrected to the real noti path the legacy service used. |
| `mutation<any, {conversationId; reason; note}>` / `payload: any` | zod-typed `ReportRequest` + `ReportResponse` (parsed at boundary) | `any` eliminated; typed boundary (Principle IV). |
| `await reportConversation(payload).unwrap()` + `try/catch` | `mutateAsync` in `onSubmit`; `onSuccess`/`onError` (or try/catch) drive feedback | Promise-based; outcome routed to UI feedback (FR-007, FR-008). |
| `Alert.alert('Thành công', …, [{onPress: navigation.goBack}])` | Paper `Snackbar`/`Dialog` success → `router.back()` on acknowledge | Localized confirmation; back-navigation via global `router` (FR-007, SC-005). |
| `Alert.alert('Lỗi', …)` in `catch` | Paper error feedback on `isError`; form values retained (RHF state untouched on failure) | Distinct error outcome; reason + note preserved for retry (FR-008, FR-009, SC-004). |
| `<ActivityIndicator/>` + `disabled={!selectedId \|\| isSubmitting}` + `buttonDisabled` style | Paper `Button loading={isPending} disabled={!isValid \|\| isPending}` | Busy state + duplicate-submit guard from RHF/mutation, themed via MD3 `#18AD4A` (FR-010, SC-006). |

### Flow (post-migration)

1. The route `app/(app)/report/[conversationId].tsx` reads `conversationId` via
   `useLocalSearchParams` and validates it with a zod param schema. If missing/invalid, the screen
   shows an error state and disables submission rather than allowing an orphan report (FR-006, edge
   case).
2. `useForm` is initialized with `{ reason: null, note: '' }` and a zod resolver: `reason` must be
   one of the predefined reason ids; `note` is trimmed, capped at the max length, and empties become
   omitted. `formState.isValid` gates the submit button alongside the mutation's `isPending`
   (FR-002, FR-003, FR-004, FR-005, FR-010).
3. Reason chips render from `constants/report-reasons.ts` with localized labels (`report.reasons.*`);
   selecting one sets `reason`. The optional note binds to an RHF-controlled multiline input
   (FR-002, FR-003, FR-011).
4. On submit, `onSubmit` calls `useReportConversation().mutateAsync({ conversationId, reason, note })`,
   which invokes `api/report.ts reportConversation` → `notiClient.put('/conversation/:id/report',
   { reason, note })`. The mutation `isPending` disables the button and shows a loading state so a
   double-tap sends exactly one report (FR-010, SC-006).
5. On success, a localized confirmation (Snackbar/Dialog) is shown; acknowledging it calls
   `router.back()` to return to the conversation context (FR-007, SC-001, SC-005). The report always
   carries the opened `conversationId` (SC-002).
6. On failure, a distinct localized error message is shown and no success confirmation appears; the
   RHF form state is untouched, so the selected reason and typed note remain for an immediate retry
   (FR-008, FR-009, SC-004, SC-005).
