import axios from 'axios';
import { env } from '@/lib/env';
import { useAuthStore } from '@/store/auth.store';

/**
 * Secondary client for the realtime/notification/call backend
 * (noti.kiddihub.site). Replaces the hard-coded base URL in the legacy
 * `api/services/callApi.ts`.
 */
export const notiClient = axios.create({
  baseURL: env.notiUrl,
  timeout: 15000,
});

notiClient.interceptors.request.use((config) => {
  const { token, tokenType } = useAuthStore.getState();
  if (token) {
    config.headers.Authorization = `${tokenType ?? 'Bearer'} ${token}`;
  }
  return config;
});
