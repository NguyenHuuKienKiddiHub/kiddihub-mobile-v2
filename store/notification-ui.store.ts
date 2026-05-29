import { create } from 'zustand';

/**
 * Notification UI state (unread badge). The notification LIST lives in TanStack
 * Query (hooks/useNotifications); only the derived badge count lives here.
 * Ports the UI-facing bits of the legacy `notificationSlice`.
 */
interface NotificationUIState {
  unreadCount: number;
  setUnreadCount: (n: number) => void;
  incrementUnread: () => void;
  reset: () => void;
}

export const useNotificationUIStore = create<NotificationUIState>((set) => ({
  unreadCount: 0,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  incrementUnread: () => set((s) => ({ unreadCount: s.unreadCount + 1 })),
  reset: () => set({ unreadCount: 0 }),
}));
