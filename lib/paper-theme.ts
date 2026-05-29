import { MD3LightTheme, configureFonts } from 'react-native-paper';
import type { MD3Theme } from 'react-native-paper';
import { colors } from '@/constants/colors';

/**
 * MD3 theme ported from the legacy App.tsx PaperProvider config:
 * primary #18AD4A, Nunito font family, roundness 30.
 */
const fontConfig = {
  fontFamily: 'Nunito-Regular',
};

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 30,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    background: colors.background,
    surface: colors.surface,
  },
  fonts: configureFonts({ config: fontConfig }),
};
