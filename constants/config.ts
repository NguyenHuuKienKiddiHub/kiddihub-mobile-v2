/** Non-secret app constants (timeouts, page sizes, buffers). */
export const config = {
  conversationsPageSize: 20,
  messagesPageSize: 30,
  notificationsPageSize: 20,
  /** Refresh LiveKit token this many ms before expiry (ported from callService). */
  livekitTokenRefreshBufferMs: 60_000,
} as const;
