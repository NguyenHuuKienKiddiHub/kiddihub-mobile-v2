import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

/**
 * Call state machine. Ports the legacy Redux `callSlice`. NOT persisted.
 * Driven by services/callService + services/incomingCallService (which use
 * useCallStore.getState()/setState() from non-React contexts).
 */
export type CallStatus =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'connected'
  | 'ended';

export type CallRole = 'caller' | 'callee';

export interface CallPeer {
  id: string;
  name: string;
  avatar?: string;
}

interface CallState {
  status: CallStatus;
  callId: string | null;
  roomName: string | null;
  role: CallRole | null;
  peer: CallPeer | null;
  error: string | null;
  setOutgoing: (p: { callId: string; roomName: string; peer: CallPeer }) => void;
  setIncoming: (p: { callId: string; roomName: string; peer: CallPeer }) => void;
  setConnecting: () => void;
  setConnected: () => void;
  setError: (message: string) => void;
  resetCall: () => void;
}

const initial = {
  status: 'idle' as CallStatus,
  callId: null,
  roomName: null,
  role: null as CallRole | null,
  peer: null as CallPeer | null,
  error: null as string | null,
};

export const useCallStore = create<CallState>()(
  immer((set) => ({
    ...initial,
    setOutgoing: ({ callId, roomName, peer }) =>
      set((s) => {
        s.status = 'outgoing';
        s.role = 'caller';
        s.callId = callId;
        s.roomName = roomName;
        s.peer = peer;
        s.error = null;
      }),
    setIncoming: ({ callId, roomName, peer }) =>
      set((s) => {
        s.status = 'incoming';
        s.role = 'callee';
        s.callId = callId;
        s.roomName = roomName;
        s.peer = peer;
        s.error = null;
      }),
    setConnecting: () =>
      set((s) => {
        s.status = 'connecting';
      }),
    setConnected: () =>
      set((s) => {
        s.status = 'connected';
      }),
    setError: (message) =>
      set((s) => {
        s.status = 'ended';
        s.error = message;
      }),
    resetCall: () => set(() => ({ ...initial })),
  })),
);
