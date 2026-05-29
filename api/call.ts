import { notiClient } from './noti-client';
import { endpoints } from './endpoints';

/**
 * Call signaling + LiveKit token API. Replaces the legacy
 * `api/services/callApi.ts` (which hard-coded noti.kiddihub.site).
 * Consumed by services/callService — NOT by React Query hooks.
 */
export interface CallActor {
  id: string; // e.g. "consultants:42" or "schools:11225"
  type: 'consultant' | 'school' | 'parent';
  name: string;
}

export async function requestLivekitToken(roomName: string, actor: CallActor) {
  const res = await notiClient.post(endpoints.call.livekitToken, { roomName, actor });
  return res.data as { token: string; expiresAt: number };
}

export async function startCall(args: { caller: CallActor; callee: CallActor }) {
  const res = await notiClient.post(endpoints.call.start, args);
  return res.data as { callId: string; roomName: string; callerToken: string };
}

export async function acceptCall(callId: string, actor: CallActor) {
  const res = await notiClient.post(endpoints.call.accept(callId), { actor });
  return res.data as { calleeToken: string; roomName: string };
}

export async function endCall(callId: string) {
  await notiClient.post(endpoints.call.end(callId), {});
}

export async function rejectCall(callId: string) {
  await notiClient.post(endpoints.call.reject(callId), {});
}
