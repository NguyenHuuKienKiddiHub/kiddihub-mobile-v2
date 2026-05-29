// IMPORTANT: side-effect import at MODULE scope (not inside the component) so the
// FCM background message handler + notifee background event handler are registered
// before any React mounts — required to handle pushes when the app is killed.
// Ports the legacy index.js `registerBackgroundCallHandler()`.
import '@/services/backgroundCallHandler';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import * as SplashScreen from 'expo-splash-screen';

import { queryClient } from '@/lib/query-client';
import { paperTheme } from '@/lib/paper-theme';
import '@/lib/i18n';
import { useAuthStore } from '@/store/auth.store';
import { useSocketLifecycle } from '@/hooks/useSocketLifecycle';
import { useCallBootstrap } from '@/hooks/useCallBootstrap';
import { usePushNavigation } from '@/hooks/usePushNavigation';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const isHydrated = useAuthStore((s) => s.isHydrated);

  // Cross-cutting app lifecycle (each implemented in its own feature spec).
  useSocketLifecycle();
  useCallBootstrap();
  usePushNavigation();

  useEffect(() => {
    if (isHydrated) void SplashScreen.hideAsync();
  }, [isHydrated]);

  if (!isHydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <PaperProvider theme={paperTheme}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(app)" />
                <Stack.Screen
                  name="call/[callId]"
                  options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
                />
              </Stack>
            </PaperProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
