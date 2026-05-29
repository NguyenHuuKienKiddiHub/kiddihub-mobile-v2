import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { platformStorage } from '@/shared/platform/storage';

/**
 * TanStack Query is the single source of truth for SERVER state — replacing
 * RTK Query and the hand-rolled normalized cache in the old conversationsSlice.
 *
 * Socket-driven live updates are applied via queryClient.setQueryData() (see
 * specs/006 + specs/007 for the per-event cache-surgery mapping).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: platformStorage,
  key: 'kiddihub-query-cache',
});

/**
 * Purge the persisted server cache. MUST be called on logout so one user's
 * conversations/messages never leak into the next session (see specs/012).
 */
export async function clearQueryCache(): Promise<void> {
  queryClient.clear();
  await platformStorage.removeItem('kiddihub-query-cache');
}
