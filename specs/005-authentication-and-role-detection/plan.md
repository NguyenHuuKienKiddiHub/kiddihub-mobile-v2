# Implementation Plan: Authentication and Role Detection

**Branch**: `005-authentication-and-role-detection` | **Date**: 2026-05-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-authentication-and-role-detection/spec.md`

## Summary

Build the V2 sign-in flow: a phone+password login screen with client-side validation, a
loading/error state, and a language toggle. On success, persist the session in the Zustand
auth store, fire-and-forget the push/call notification registration (handoff to spec 011),
fetch the user profile via React Query, and let the Expo Router group layouts redirect the
user to the consultant or parent home based on role. Role is derived from the profile id
against the configured consultant id list. This replaces the legacy `LoginScreen` (manual
`Animated` form + RTK Query `useLoginMutation` + Redux `authSlice.loginSuccess` dispatch +
imperative `navigation.reset`).

## Technical Context

**Language/Version**: TypeScript (strict), React 19, React Native 0.81.x

**Primary Dependencies**: Expo SDK 54 (dev-client, New Architecture), `expo-router` (typed
routes), `zustand` + `immer` (+ `persist` via `platformStorage`), `@tanstack/react-query`,
`axios`, `react-hook-form` + `zod`, `react-native-paper` (MD3, primary `#18AD4A`, Nunito),
`i18next` (vi/en)

**Storage**: Session persisted via `platformStorage` (AsyncStorage) behind the zustand
`persist` middleware (`kiddihub-auth`). Credentials are never persisted.

**Testing**: Manual acceptance per spec scenarios on iOS + Android dev-client; zod schema
unit-level checks for the phone/password form and the login response.

**Target Platform**: iOS + Android only (no web)

**Project Type**: Mobile (Expo Router app + API/services/store layers in repo root)

**Performance Goals**: Reach role home in < 5s on a normal connection (SC-001); zero network
requests for client-invalid input (SC-002).

**Constraints**: Notification registration must not block navigation (FR-012); exactly one
request per submit (SC-006); offline relaunch with a non-expired session is treated as
signed in.

**Scale/Scope**: One login screen, ~3 login components, 1 mutation hook, 1 role hook (reused),
1 auth store (existing), small additions to `api/auth.ts` and `lib/env.ts`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Server state vs client state (NON-NEGOTIABLE)**: PASS. Session (client state) lives in
  `store/auth.store.ts`. User profile (server state) lives in React Query via
  `hooks/useUserProfile`. Role is derived, not cached in a store. No server lists in Zustand.
- **II. File-based routing via Expo Router**: PASS. Login is `app/(auth)/login.tsx`. Auth/role
  gating uses `<Redirect>` in `app/(auth)/_layout.tsx` and `app/(app)/_layout.tsx` — no
  imperative `navigation.reset`, no route registry. Post-login navigation is the store state
  change driving the redirect (or a `router.replace` to `/(app)/home`).
- **III. Framework-agnostic singletons**: PASS. This feature adds no singleton coupling. The
  notification registration trigger is invoked via the spec-011 entry point (a plain function);
  the auth store remains readable via `useAuthStore.getState()` for `api/client.ts`.
- **IV. Validated config & typed boundaries**: PASS. `EXPO_PUBLIC_CONSULTANT_IDS` flows through
  `lib/env.ts` (zod). The login response is parsed by `LoginResponseSchema` (zod) in
  `api/auth.ts` before entering state. The form is validated by a zod resolver. `strict` on.
- **V. Native modules behind config plugins; dev-client only**: PASS (no native module added
  here). The FCM/VoIP registration that this feature triggers is owned and guarded by spec 011.

No violations — Complexity Tracking table omitted.

## Project Structure

### Documentation (this feature)

```text
specs/005-authentication-and-role-detection/
├── spec.md              # WHAT/WHY (done)
└── plan.md              # This file (HOW)
```

### Source Code (repository root)

```text
app/
├── (auth)/
│   ├── _layout.tsx              # EXISTS — redirects to /(app)/home when session valid
│   └── login.tsx                # IMPLEMENT — screen: WelcomeView + LoginForm, wires useLogin
└── (app)/
    ├── _layout.tsx              # EXISTS — guards session, redirects to role home via useRole
    ├── (parent)/messages.tsx    # parent home target
    └── (consultant)/inbox.tsx   # consultant home target

components/login/
├── LoginForm.tsx                # IMPLEMENT — react-hook-form + zod, phone/password, inline errors, loading
├── WelcomeView.tsx              # ADD — welcome/CTA panel (ported from legacy WelcomeView)
└── (LanguageToggle)             # reuse a shared language toggle bound to language.store

api/
├── auth.ts                      # EXTEND — login() + LoginResponseSchema (exists; change body to phone)
├── client.ts                    # EXISTS — axios client injects Authorization from auth.store
└── endpoints.ts                 # EXISTS — endpoints.auth.login

hooks/
├── useLogin.ts                  # ADD — useMutation(login) → auth.store.loginSuccess + role routing + noti trigger
├── useRole.ts                   # EXISTS — profile.id ∈ env.consultantIds ? 'consultant' : 'parent'
└── useUserProfile.ts            # EXISTS — React Query user profile (gates role)

store/
├── auth.store.ts                # EXISTS — loginSuccess / logout / isSessionValid / isHydrated (persisted)
└── language.store.ts            # EXISTS — vi/en toggle, drives i18next

lib/
└── env.ts                       # EXISTS — env.consultantIds (zod-validated EXPO_PUBLIC_CONSULTANT_IDS)
```

**Structure Decision**: Mobile Expo Router project at repo root. This feature lands almost
entirely in the existing scaffold: implement the two TODO placeholders (`app/(auth)/login.tsx`,
`components/login/LoginForm.tsx`), add `components/login/WelcomeView.tsx` and `hooks/useLogin.ts`,
and adjust `api/auth.ts` to take a phone-based body. The auth store, env, client, role hook, and
both group `_layout.tsx` guards already exist and are reused as the navigation/role backbone.

## Migration Mapping (legacy → V2)

| Legacy (mobileapp) | V2 (kiddihub-v2) | Notes |
|---|---|---|
| `screens/LoginScreen.tsx` (manual `Animated` welcome→form transition, `navigation.reset`) | `app/(auth)/login.tsx` + `components/login/WelcomeView.tsx` | Drop `navigation.reset`; routing is by store state + Expo Router `<Redirect>`. Animation kept as presentational only. |
| `components/screens/login/LoginForm.tsx` (controlled state, manual `Alert` validation in `handleLogin`) | `components/login/LoginForm.tsx` | `react-hook-form` + `zod` resolver; inline field errors instead of `Alert`; Paper `TextInput` retained for MD3 look. |
| `isValidPhone` regex `^(0|\+84)[0-9]{9,10}$` in `LoginScreen` | zod `phone` rule in the form schema | Email path dropped (phone-only per spec). |
| `useLoginMutation` (RTK Query, `apiSlice.login`) | `api/auth.ts login()` + `hooks/useLogin` (`@tanstack/react-query` `useMutation`) | Request body becomes `{ phone, password }`; response parsed by `LoginResponseSchema` (zod). |
| `apiSlice.transformResponse` (unwrap `.data`) | `LoginResponseSchema.parse(res.data)` in `api/auth.ts` | Boundary validation per Principle IV. |
| `authSlice.loginSuccess` (Redux + manual `AsyncStorage.setItem('authData')`) | `useAuthStore.loginSuccess(payload)` | Persistence handled by zustand `persist`; `useLogin` computes `expiresAt = Date.now() + expires_in*1000`. |
| `authSlice.restoreToken` (manual rehydrate on boot) | `auth.store` `persist` + `onRehydrateStorage`/`isHydrated` + `isSessionValid()` | Replaces hand-rolled token restore (FR-013). |
| `authSlice.logout` (+ `AsyncStorage.removeItem`) | `useAuthStore.logout()` | Persist middleware clears the partialized session (FR-014). |
| `isUserConsultant(user.id)` + `CONSULTANT_IDS` from `@env` (`utils/consultantUtils.ts`) | `hooks/useRole` + `env.consultantIds` (from `lib/env.ts`) | Same comparison; env now zod-validated, no `@env`. |
| Role→initial route (`ConversationConsultant` vs `Message`) via `navigation.reset` | `app/(app)/_layout.tsx` renders `(consultant)` vs `(parent)` by `useRole()` | Declarative role routing (FR-008, FR-015, FR-016 safe default = parent). |
| `registerForNotifications()` + `FCMHelper.resetRegistrationStatus()` called inline after login | fire-and-forget trigger from `hooks/useLogin` on success (handoff to spec 011) | Must not block navigation (FR-012); detailed mechanics owned by spec 011. |
| `changeLanguage(newLanguage)` + local `language` state + `LanguageSelector` | `store/language.store` `setLanguage` (drives i18next) + shared toggle on login | Persisted vi/en (FR-011). |
| Profile fetch via raw `fetch(`${API_URL}/account?with=profile,schools`)` | `hooks/useUserProfile` (`useQuery`, `endpoints.user.profile`, `apiClient`) | Server state in React Query; Authorization injected by `api/client` interceptor. |

### Flow (post-migration)

1. `LoginForm` validates `{ phone, password }` with a zod resolver; invalid input shows inline
   errors and never submits (FR-002..FR-004).
2. Submit calls `useLogin` (`useMutation`); the button shows loading and is disabled while pending
   (FR-009, SC-006).
3. On success, `useLogin` maps the validated `LoginResponse` to a `LoginPayload`
   (`expiresAt = Date.now() + expires_in*1000`) and calls `auth.store.loginSuccess`, then fires the
   spec-011 notification registration without awaiting it (FR-012).
4. `isAuthenticated` flips → `app/(auth)/_layout.tsx` `<Redirect>` sends the user into `(app)`;
   `app/(app)/_layout.tsx` resolves `useRole()` (which depends on `useUserProfile`) and renders the
   `(consultant)` or `(parent)` stack (FR-007, FR-008, FR-016 default parent if profile missing).
5. On failure, the mutation error is surfaced as one clear localized message (FR-010, SC-005).
6. On relaunch, `auth.store` rehydrates; `isSessionValid()` decides login vs app (FR-013); `logout()`
   clears it (FR-014).
