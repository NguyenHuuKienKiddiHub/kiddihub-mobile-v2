import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { useAuthStore } from '@/store/auth.store';
import type { UserProfile } from '@/types';

/** Server state for the signed-in user. Replaces RTK Query `useGetUserProfileQuery`. */
export function useUserProfile() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['user', 'profile'],
    enabled: isAuthenticated,
    queryFn: async (): Promise<UserProfile> => {
      const res = await apiClient.get(endpoints.user.profile);
      return res.data as UserProfile;
    },
  });
}
