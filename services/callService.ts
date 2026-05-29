import { router } from 'expo-router';
import { useCallStore } from '@/store/call.store';
import * as callApi from '@/api/call';

/**
 * LiveKit call orchestration singleton. KEPT from the legacy app, de-Reduxed:
 * uses useCallStore.getState()/setState() + the global expo-router `router`
 * instead of `store` + a manual navigation ref. See specs/009.
 *
 * Token caching (refresh buffer) is preserved from the original.
 */
class CallService {
  async startOutgoingCall(args: { caller: callApi.CallActor; callee: callApi.CallActor }) {
    const { callId, roomName } = await callApi.startCall(args);
    useCallStore.getState().setOutgoing({
      callId,
      roomName,
      peer: { id: args.callee.id, name: args.callee.name },
    });
    router.push(`/call/${callId}?role=caller`);
  }

  async endCall(callId: string): Promise<void> {
    await callApi.endCall(callId);
    useCallStore.getState().resetCall();
  }
}

export const callService = new CallService();
