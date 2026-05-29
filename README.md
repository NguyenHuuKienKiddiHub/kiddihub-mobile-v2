# KiddiHub V2

Native iOS + Android app (parents ↔ school consultants): real-time chat, LiveKit
audio/video calls, and push/VoIP notifications. This repo is a **re-architecture** of
the legacy bare-React-Native app onto a modern Expo stack, built **Spec-Driven** with
[GitHub Spec Kit](https://github.com/github/spec-kit).

> ⚠️ This app uses native modules (LiveKit/WebRTC, CallKeep, VoIP push, Firebase,
> Notifee) via Expo **config plugins**. It runs in a **custom dev-client only** — it
> will NOT run in Expo Go.

## Stack

Expo SDK 54 · React Native 0.81 · React 19 · expo-router (typed routes) ·
Zustand + immer · TanStack React Query · axios · react-hook-form + zod ·
react-native-paper · i18next (vi/en) · LiveKit · socket.io · Firebase + Notifee + CallKeep.

See [`docs/cau-truc-du-an.md`](docs/cau-truc-du-an.md) for the full structure and the
old→new migration map, and [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
for the binding architecture rules.

## Getting started

```bash
# 1. Install JS deps (run with expo to resolve SDK-54-correct versions)
npx expo install

# 2. Configure env (validated by lib/env.ts at boot)
cp .env.example .env   # then edit values

# 3. Add Firebase config files (git-ignored)
#    ios/GoogleService-Info.plist  +  android google-services.json
#    (wired through @react-native-firebase/app in app.config.ts)

# 4. Generate native projects from app.config.ts (config plugins)
npx expo prebuild

# 5. Build + run a dev-client
npx expo run:ios       # or: npm run ios
npx expo run:android   # or: npm run android
```

## Scripts

```bash
npm start        # expo start --dev-client (Metro)
npm run ios      # expo run:ios
npm run android  # expo run:android
npm run prebuild # expo prebuild (regenerate ios/ + android/)
npm run lint     # eslint .
npm run format   # prettier --write
npm run typecheck# tsc --noEmit
npm test         # jest
```

## Spec-Driven Development

Features are specified before they are built. Each lives in `specs/NNN-feature-name/`
(`spec.md` = WHAT, `plan.md` = HOW, `tasks.md` = steps). Use the Spec Kit skills:

```
/speckit-specify → /speckit-clarify → /speckit-plan → /speckit-tasks → /speckit-implement
```

Recommended build order: `001 → 002 → 003 → 004 → 008 → 005 → (006 ∥ 007) → 011 → 009 → 010 → 012 → 013`, with `014` cross-cutting.
