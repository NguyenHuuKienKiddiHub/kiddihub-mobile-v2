import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { platformStorage } from '@/shared/platform/storage';

/**
 * School metadata + consultant inbox filter selections. Ports legacy
 * `schoolSlice`. Reference metadata (categories/programs/tuitions) is seeded
 * from store/schoolCategory.json in the legacy app; selections persist.
 */
export interface ConsultantFilters {
  categoryId?: string;
  studyProgramId?: string;
  tuitionValue?: string;
  childrenAge?: string;
}

interface SchoolFiltersState {
  filters: ConsultantFilters;
  setFilters: (f: Partial<ConsultantFilters>) => void;
  clearFilters: () => void;
}

export const useSchoolFiltersStore = create<SchoolFiltersState>()(
  persist(
    (set) => ({
      filters: {},
      setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
      clearFilters: () => set({ filters: {} }),
    }),
    {
      name: 'kiddihub-school-filters',
      storage: createJSONStorage(() => platformStorage),
    },
  ),
);
