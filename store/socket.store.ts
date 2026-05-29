import { create } from 'zustand';

/**
 * Observable socket connection state. The transport itself lives in
 * services/socketService (a framework-agnostic singleton); the old Redux
 * `socketSlice` + `socketMiddleware` are replaced by this store +
 * hooks/useSocketLifecycle. See specs/008.
 */
export type SocketStatus = 'disconnected' | 'connecting' | 'connected';

interface SocketState {
  status: SocketStatus;
  joinedNodes: string[];
  setStatus: (status: SocketStatus) => void;
  addJoinedNode: (node: string) => void;
  reset: () => void;
}

export const useSocketStore = create<SocketState>((set) => ({
  status: 'disconnected',
  joinedNodes: [],
  setStatus: (status) => set({ status }),
  addJoinedNode: (node) =>
    set((s) => ({ joinedNodes: Array.from(new Set([...s.joinedNodes, node])) })),
  reset: () => set({ status: 'disconnected', joinedNodes: [] }),
}));
