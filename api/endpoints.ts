/** Central URL path constants. Replaces scattered string literals + RTK Query endpoints. */
export const endpoints = {
  auth: {
    login: '/auth/login',
  },
  user: {
    profile: '/user/profile',
  },
  conversations: {
    bySchool: '/conversations/school',
    byConsultant: '/conversations/consultant',
    detail: (id: string) => `/conversations/${id}`,
    messages: (id: string) => `/conversations/${id}/messages`,
  },
  notifications: {
    list: '/notifications',
    notifySettings: '/notify-settings',
  },
  report: {
    create: '/reports',
  },
  // noti.kiddihub.site
  call: {
    livekitToken: '/livekit/token',
    start: '/call/start',
    accept: (id: string) => `/call/${id}/accept`,
    end: (id: string) => `/call/${id}/end`,
    reject: (id: string) => `/call/${id}/reject`,
  },
  voip: {
    token: '/voip/token',
  },
} as const;
