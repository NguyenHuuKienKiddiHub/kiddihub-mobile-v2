/**
 * Zustand store barrel. Replaces the legacy Redux `store/index.ts`
 * (configureStore + combineReducers + middleware).
 *
 * Client/UI state → these stores. Server state → TanStack Query (lib/query-client).
 */
export { useAuthStore } from './auth.store';
export type { LoginPayload } from './auth.store';
export { useCallStore } from './call.store';
export type { CallStatus, CallRole, CallPeer } from './call.store';
export { useChatUIStore } from './chat-ui.store';
export type { CurrentSchool } from './chat-ui.store';
export { useSocketStore } from './socket.store';
export type { SocketStatus } from './socket.store';
export { useLanguageStore } from './language.store';
export type { AppLanguage } from './language.store';
export { useNotificationUIStore } from './notification-ui.store';
export { useSchoolFiltersStore } from './school-filters.store';
export type { ConsultantFilters } from './school-filters.store';
