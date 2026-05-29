import axios from 'axios';
import { env } from '@/lib/env';
import { useAuthStore } from '@/store/auth.store';

/**
 * Main REST client (api.kiddihub.site/v2). Replaces the RTK Query
 * `createDynamicBaseQuery` + the legacy axios `client.ts`.
 *
 * - baseURL from validated env
 * - Authorization header injected from the auth store (non-React access)
 * - explicit User-Agent to bypass Cloudflare Super Bot Fight Mode (ported)
 * - 401 → clears the session
 */
export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 15000,
  headers: {
    'User-Agent': 'KiddiHub-Mobile/2.0 (ReactNative)',
  },
});

apiClient.interceptors.request.use((config) => {
  const { token, tokenType } = useAuthStore.getState();
  if (token) {
    config.headers.Authorization = `${tokenType ?? 'Bearer'} ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  },
);
