import { useEffect } from 'react';
import { router } from 'expo-router';
// import messaging from '@react-native-firebase/messaging';

/**
 * FCM deep-link navigation. Replaces the legacy AppNavigator
 * getInitialNotification()/onNotificationOpenedApp() + CommonActions.reset()
 * with expo-router `router`. See specs/011.
 *
 * Branches on notification screen type → route:
 *  - notification  → /(app)/(parent)/notifications (or consultant)
 *  - consultant chat → /(app)/chat/[id]?nodeType=consultants
 *  - default chat  → /(app)/chat/[id]
 */
export function usePushNavigation(): void {
  useEffect(() => {
    // TODO(spec 011): wire messaging().getInitialNotification() +
    // onNotificationOpenedApp() and route via `router.push(...)`.
    void router;
  }, []);
}
