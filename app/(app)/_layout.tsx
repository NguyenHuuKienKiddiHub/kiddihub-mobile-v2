import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '@/store/auth.store';
import { useRole } from '@/hooks/useRole';

/**
 * Authenticated group. Guards the session and routes by role.
 * Replaces the legacy AppNavigator auth-guard + MainNavigator role-based
 * initial route.
 */
export default function AppLayout() {
  const isValid = useAuthStore((s) => s.isSessionValid());
  const role = useRole();

  if (!isValid) return <Redirect href="/(auth)/login" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Role groups + chat/report/home are all children of this stack. */}
      {role === 'consultant' ? (
        <Stack.Screen name="(consultant)" />
      ) : (
        <Stack.Screen name="(parent)" />
      )}
    </Stack>
  );
}
