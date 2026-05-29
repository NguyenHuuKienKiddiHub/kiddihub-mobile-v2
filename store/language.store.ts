import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { platformStorage } from '@/shared/platform/storage';
import i18n from '@/lib/i18n';

/** Ports legacy `languageSlice`. Persists the chosen language and drives i18next. */
export type AppLanguage = 'vi' | 'en';

interface LanguageState {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'vi',
      setLanguage: (language) => {
        void i18n.changeLanguage(language);
        set({ language });
      },
    }),
    {
      name: 'kiddihub-language',
      storage: createJSONStorage(() => platformStorage),
    },
  ),
);
