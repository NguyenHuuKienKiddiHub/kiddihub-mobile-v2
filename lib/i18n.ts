import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import vi from '@/locales/translations/vi.json';
import en from '@/locales/translations/en.json';

/**
 * i18next init. Default language comes from the device locale (expo-localization
 * replaces react-native-localize); runtime switching is driven by
 * store/language.store.ts which calls i18n.changeLanguage().
 */
const deviceLanguage = getLocales()[0]?.languageCode ?? 'vi';

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: ['vi', 'en'].includes(deviceLanguage) ? deviceLanguage : 'vi',
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
});

export default i18n;
