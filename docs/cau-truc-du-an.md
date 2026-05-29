# Cấu trúc dự án KiddiHub V2

Tài liệu này mô tả cấu trúc thư mục và stack công nghệ của **KiddiHub V2** — bản
re-architecture của app KiddiHub cũ sang stack hiện đại, xây dựng theo **Spec-Driven
Development** (GitHub Spec Kit). Mục tiêu: giúp developer mới nắm toàn cảnh trong vài phút.

> App chat + gọi (LiveKit) + thông báo/VoIP cho phụ huynh và tư vấn viên trường học.
> Native iOS + Android (KHÔNG web). Bundle: `com.kiddihub`.

---

## 1. Thông tin tổng quan

| Mục | Giá trị |
|---|---|
| Tên package | `kiddihub` (v2.0.0) |
| Tên hiển thị | KiddiHub |
| Bundle iOS / Android | `com.kiddihub` |
| Expo SDK | `~54.0.33` |
| React Native | `0.81.5` (New Architecture bật) |
| React | `19.1.0` |
| TypeScript | `~5.9.2` (`strict: true`) |
| Routing | `expo-router` (file-based) + `typedRoutes: true` |
| Nền tảng | iOS, Android (native-only, **dev-client bắt buộc**) |
| Path alias | `@/*` → root project |

---

## 2. Cấu trúc thư mục

```
/
├── app/                          # Expo Router — file-based routing
│   ├── _layout.tsx               # Root: providers (QueryClient, Paper, i18n, SafeArea,
│   │                             #   Keyboard) + splash gate + side-effect import
│   │                             #   backgroundCallHandler + mount lifecycle hooks
│   ├── +not-found.tsx
│   ├── (auth)/                   # Nhóm chưa đăng nhập
│   │   ├── _layout.tsx           # Redirect → (app) nếu đã đăng nhập
│   │   └── login.tsx
│   ├── (app)/                    # Nhóm đã đăng nhập (auth guard)
│   │   ├── _layout.tsx           # Guard session + redirect theo role
│   │   ├── home.tsx              # Landing → redirect đúng tab theo role
│   │   ├── (parent)/             # Tabs cho phụ huynh
│   │   │   ├── _layout.tsx       # Tabs: Messages / Notifications / Account
│   │   │   ├── messages.tsx · notifications.tsx · account.tsx
│   │   ├── (consultant)/         # Tabs cho tư vấn viên
│   │   │   ├── _layout.tsx       # Tabs: Inbox / Notifications / Account
│   │   │   ├── inbox.tsx · notifications.tsx · account.tsx
│   │   ├── chat/[conversationId].tsx     # Chi tiết hội thoại (GiftedChat)
│   │   └── report/[conversationId].tsx   # Báo cáo hội thoại
│   └── call/[callId].tsx         # Màn hình gọi — fullScreenModal, không vuốt tắt
│
├── api/                          # axios + request fns (THAY RTK Query services)
│   ├── client.ts                 # axios instance (API_URL) + auth interceptor + UA header
│   ├── noti-client.ts            # axios instance (NOTI_URL) cho call/notification
│   ├── endpoints.ts              # hằng số path
│   ├── auth.ts · call.ts · ...   # request fns + zod schema theo resource
│
├── hooks/                        # TanStack Query hooks + lifecycle hooks
│   ├── useUserProfile.ts · useRole.ts
│   ├── useSchoolConversations · useConsultantConversations · useMessages · useSendMessage
│   ├── useNotifications · useLogin · useCall · useSocketChat
│   └── useSocketLifecycle · useCallBootstrap · usePushNavigation · useNotificationTracker
│
├── store/                        # Zustand stores (THAY 8 Redux slices)
│   ├── auth.store.ts             # token/session — persist
│   ├── call.store.ts             # state machine cuộc gọi — không persist
│   ├── chat-ui.store.ts          # currentSchool/typing/draft (KHÔNG chứa server list)
│   ├── notification-ui.store.ts · school-filters.store.ts · language.store.ts
│   ├── socket.store.ts           # trạng thái kết nối socket
│   └── index.ts
│
├── services/                     # Singleton framework-agnostic (GIỮ, bỏ Redux)
│   ├── callService.ts · incomingCallService.ts · socketService.ts
│   ├── backgroundCallHandler.ts  # đăng ký ở module scope (import side-effect trong _layout)
│   └── navigationTracker.ts
│
├── lib/                          # Setup third-party
│   ├── env.ts                    # zod-validate EXPO_PUBLIC_* (fail-fast)
│   ├── query-client.ts           # QueryClient + AsyncStorage persister + clearQueryCache
│   ├── storage.ts · i18n.ts · paper-theme.ts · (firebase.ts · notifee.ts)
│
├── shared/platform/              # storage.ts (AsyncStorage abstraction) · device.ts
├── components/                   # UI theo feature: chat/ call/ login/ conversation/ ...
├── constants/                    # colors.ts · config.ts (design tokens, page sizes)
├── types/                        # DTO/domain types dùng chung
├── locales/translations/         # vi.json · en.json
├── assets/fonts/                 # Nunito (*.ttf)
├── plugins/                      # config plugin local (withVoipPush.js)
│
├── app.config.ts                 # Expo config (name, bundle, plugins, newArch, typedRoutes)
├── babel.config.js · metro.config.js
├── eslint.config.js              # ESLint 9 flat + expo + prettier
├── .prettierrc · tsconfig.json   # Prettier 3 · strict + alias @/*
├── .env / .env.example           # EXPO_PUBLIC_API_URL / NOTI_URL / CONSULTANT_IDS
├── CLAUDE.md                     # convention cho AI/dev
│
├── specs/                        # Spec Kit features (NNN-feature-name/)
└── .specify/                     # Spec Kit config (memory/constitution.md, templates, scripts)
    └── .claude/skills/speckit-*  # slash skills: specify/plan/tasks/implement/...
```

---

## 3. Dependencies chính

| Nhóm | Package |
|---|---|
| Framework | `expo` ~54, `react` 19.1, `react-native` 0.81.5, `react-native-reanimated` ~4, `react-native-worklets` |
| Routing | `expo-router` ~6, `expo-linking`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler` |
| Server state | `@tanstack/react-query` (+ persist-client + async-storage-persister), `axios` |
| Client state | `zustand`, `immer` |
| Forms | `react-hook-form`, `@hookform/resolvers`, `zod` |
| Storage | `@react-native-async-storage/async-storage` |
| Realtime/Call | `socket.io-client`, `@livekit/react-native` (+ webrtc + `livekit-client`), `react-native-callkeep`, `react-native-voip-push-notification` |
| Push | `@react-native-firebase/app` + `messaging`, `@notifee/react-native` |
| UI/i18n | `react-native-paper`, `@expo/vector-icons`, `react-native-gifted-chat`, `react-native-render-html`, `i18next` + `react-i18next`, `expo-localization`, `expo-font` |
| Config plugins | `@config-plugins/react-native-webrtc`, `@config-plugins/react-native-callkeep`, `expo-build-properties`, local `plugins/withVoipPush` |
| Dev | `typescript` ~5.9, `eslint` 9 + `eslint-config-expo` + `eslint-config-prettier`, `prettier` 3, `jest-expo` |

---

## 4. Kiến trúc & luồng dữ liệu

```
[ Route (app/**/*.tsx) ]
        │ dùng hook
        ▼
[ hooks/useXxx.ts ] ── React Query ──▶ cache server state, loading, refetch
        │ gọi                                  ▲
        ▼                                       │ socket setQueryData (live update)
[ api/xxx.ts ] ── axios ──▶ apiClient/notiClient ── EXPO_PUBLIC_API_URL / NOTI_URL (lib/env)

Zustand stores (auth/call/chat-ui/...) ── persist qua ──▶ shared/platform/storage (AsyncStorage)

services/* (singleton) ── getState/setState + global router ──▶ chạy được cả khi app killed
        ▲
        │ socket events (chat → query cache, call → incomingCallService)
[ services/socketService ]  ←─ useSocketLifecycle (connect sau auth, report app-state)
```

- **Server state** → React Query (KHÔNG nhồi vào Zustand).
- **Client/UI/session state** → Zustand + immer + persist.
- **Routing** → Expo Router file-based, typed routes; điều hướng imperative qua global `router`.
- **Native side-effects** (call/socket/push) → singleton framework-agnostic, chạy được headless.

---

## 5. Bản đồ migration (cũ → mới)

| Cũ (KiddiHub) | Mới (KiddiHub V2) |
|---|---|
| `routes/AppNavigator` (root + bootstrap + FCM nav) | `app/_layout.tsx` + `hooks/useCallBootstrap` + `usePushNavigation` + `useSocketLifecycle` |
| `routes/MainNavigator` (role initial route) | `app/(app)/_layout.tsx` + `(parent)/`,`(consultant)/` groups |
| `routes/AuthNavigator` | `app/(auth)/_layout.tsx` + `login.tsx` |
| `authSlice` / `callSlice` / `schoolSlice` / `languageSlice` / `socketSlice` | `store/auth.store` / `call.store` / `school-filters.store` / `language.store` / `socket.store` |
| `conversationsSlice` (server lists/messages) | **React Query cache** (`useSchoolConversations`, `useConsultantConversations`, `useMessages`) + `setQueryData` cho socket |
| `conversationsSlice` (currentSchool/typing) | `store/chat-ui.store.ts` |
| `notificationSlice` (list) → React Query; (badge) → `store/notification-ui.store` |
| `api/services/*` (RTK Query) | `api/*.ts` + `hooks/useGetXxx` (TanStack Query) |
| `services/{call,socket,incomingCall,backgroundCall}` + `navigationService` | giữ nguyên dưới `services/*`, bỏ phụ thuộc Redux, dùng store + global `router` |
| `index.js` (firebase + bg handler ở process-load) | import side-effect `@/services/backgroundCallHandler` ở đầu `app/_layout.tsx` |
| `@env` (react-native-dotenv) | `lib/env.ts` (zod) |
| `App.tsx` Paper theme | `lib/paper-theme.ts` mount trong `app/_layout.tsx` |
| `setNavigation/getNavigation` ref | global `router` từ `expo-router` |
| Redux Toolkit / RTK Query / react-redux / inversify / react-native-dotenv | **đã loại bỏ** |

---

## 6. Danh sách Spec Kit features

**Nền tảng:** `001-project-scaffold-tooling` · `002-spec-kit-integration` ·
`003-state-and-storage-foundation` · `004-navigation-shell-and-auth-guard`

**Tính năng:** `005-authentication-and-role-detection` · `006-parent-conversations-and-chat` ·
`007-consultant-inbox` · `008-realtime-socket-lifecycle` · `009-livekit-calls` ·
`010-incoming-call-handling` · `011-notifications-and-push` · `012-account-and-profile` ·
`013-report-conversation` · `014-i18n-and-localization`

Thứ tự build: **001 → 002 → 003 → 004 → 008 → 005 → (006 ∥ 007) → 011 → 009 → 010 → 012 → 013**, 014 xuyên suốt.
