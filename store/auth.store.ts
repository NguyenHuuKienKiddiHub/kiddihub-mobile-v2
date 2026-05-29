import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { platformStorage } from '@/shared/platform/storage';

/**
 * Auth/session store. Ports the legacy Redux `authSlice`.
 * Persisted via platformStorage (AsyncStorage) so the session survives restart.
 *
 * Singletons (services/*) read the token via `useAuthStore.getState()` without
 * needing React — this replaces the old `store.getState().auth` access pattern.
 */
export interface LoginPayload {
  token: string;
  tokenType: string;
  expiresIn: number;
  expiresAt: number;
}

interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  tokenType: string | null;
  expiresAt: number | null;
  isHydrated: boolean;
  loginSuccess: (payload: LoginPayload) => void;
  logout: () => void;
  /** True if a token exists and is not past expiry. */
  isSessionValid: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    immer((set, get) => ({
      isAuthenticated: false,
      token: null,
      tokenType: null,
      expiresAt: null,
      isHydrated: false,
      loginSuccess: (payload) =>
        set((s) => {
          s.isAuthenticated = true;
          s.token = payload.token;
          s.tokenType = payload.tokenType;
          s.expiresAt = payload.expiresAt;
        }),
      logout: () =>
        set((s) => {
          s.isAuthenticated = false;
          s.token = null;
          s.tokenType = null;
          s.expiresAt = null;
        }),
      isSessionValid: () => {
        const { token, expiresAt } = get();
        if (!token) return false;
        if (expiresAt && Date.now() >= expiresAt) return false;
        return true;
      },
    })),
    {
      name: 'kiddihub-auth',
      storage: createJSONStorage(() => platformStorage),
      partialize: (s) => ({
        token: s.token,
        tokenType: s.tokenType,
        expiresAt: s.expiresAt,
        isAuthenticated: s.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.isHydrated = true;
      },
    },
  ),
);
