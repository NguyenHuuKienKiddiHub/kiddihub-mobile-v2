import { useSocketStore } from '@/store/socket.store';

/**
 * Framework-agnostic socket.io singleton. KEPT from the legacy app but
 * de-Reduxed: it writes to Zustand stores + the React Query cache via callbacks
 * instead of dispatching Redux actions. See specs/008.
 *
 * Multiplexes two concerns on one connection (noti.kiddihub.site):
 *  - chat: newMessage, updateConversation, updateConsultantConversation, typing, seen
 *  - calls: call:incoming/cancelled/rejected/ended/timeout, user:identify, user:state
 */
class SocketService {
  connect(): void {
    useSocketStore.getState().setStatus('connecting');
    // TODO(spec 008): create io(env.notiUrl) client, wire handlers, identify, etc.
  }

  disconnect(): void {
    useSocketStore.getState().reset();
    // TODO(spec 008): tear down socket.
  }

  reportAppState(_state: 'active' | 'background'): void {
    // TODO(spec 008): emit user:state so backend decides VoIP/FCM push.
  }
}

export const socketService = new SocketService();
