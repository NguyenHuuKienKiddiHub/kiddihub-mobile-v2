import { useEffect } from 'react';
import { useUserProfile } from './useUserProfile';
import { incomingCallService } from '@/services/incomingCallService';

/**
 * Cold-start replay of pending incoming calls + accept intent persisted by the
 * background handler. Ports the legacy AppNavigator useEffect. See specs/010.
 *
 * Must run in the root layout (after mount) — router is only safe to call once
 * the layout is mounted, so killed-state navigation defers to here.
 */
export function useCallBootstrap(): void {
  const { data: profile } = useUserProfile();

  useEffect(() => {
    void incomingCallService.replayPendingCalls();
  }, []);

  useEffect(() => {
    if (profile) {
      incomingCallService.setLocalActor(profile);
      void incomingCallService.tryProcessPendingAccept();
    }
  }, [profile]);
}
