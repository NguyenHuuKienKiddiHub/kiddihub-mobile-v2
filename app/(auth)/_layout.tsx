import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '@/store/auth.store';

/** Auth group — if already signed in, bounce to the app. */
export default function AuthLayout() {
  const isValid = useAuthStore((s) => s.isSessionValid());
  if (isValid) return <Redirect href="/(app)/home" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
