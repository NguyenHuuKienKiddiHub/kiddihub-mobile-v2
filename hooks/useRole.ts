import { useMemo } from 'react';
import { env } from '@/lib/env';
import { useUserProfile } from './useUserProfile';
import type { UserRole } from '@/types';

/**
 * Single source of truth for role. Ports legacy `isUserConsultant()` (env
 * CONSULTANT_IDS list). Isolating it here means a future server-driven role
 * flag is a one-file change. Used by (app)/_layout and usePushNavigation so the
 * guard and deep-link routing always agree.
 */
export function useRole(): UserRole {
  const { data: profile } = useUserProfile();
  return useMemo<UserRole>(() => {
    if (profile && env.consultantIds.includes(String(profile.id))) {
      return 'consultant';
    }
    return 'parent';
  }, [profile]);
}
