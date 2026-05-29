import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAuthStore } from '@/store/auth.store';
import { socketService } from '@/services/socketService';

/**
 * Owns the socket connection lifecycle from the root layout. Replaces the
 * legacy Redux `socketMiddleware`. See specs/008.
 *
 * - connect only after auth; disconnect on logout
 * - report app-state (active/background) so the backend decides VoIP/FCM push
 * - re-identify + re-emit state on reconnect (handled inside socketService)
 */
export function useSocketLifecycle(): void {
  const isValid = useAuthStore((s) => s.isSessionValid());

  useEffect(() => {
    if (!isValid) {
      socketService.disconnect();
      return;
    }
    socketService.connect();
    const sub = AppState.addEventListener('change', (state) => {
      socketService.reportAppState(state === 'active' ? 'active' : 'background');
    });
    return () => {
      sub.remove();
    };
  }, [isValid]);
}
