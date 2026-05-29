/**
 * Process-load background handler. Imported for SIDE EFFECTS at the top of
 * app/_layout.tsx (module scope) so it registers before React mounts —
 * replaces the legacy index.js `registerBackgroundCallHandler()`.
 *
 * Registers (see specs/010):
 *  - messaging().setBackgroundMessageHandler(...)  — FCM data pushes when killed
 *  - notifee.onBackgroundEvent(...)                — CALL notification actions
 * and persists pending calls / accept-intent to storage for cold-start replay
 * (consumed by hooks/useCallBootstrap).
 */

// import messaging from '@react-native-firebase/messaging';
// import notifee from '@notifee/react-native';

export function registerBackgroundCallHandler(): void {
  // TODO(spec 010): register FCM + notifee background handlers here.
}

// Side-effect registration on import.
registerBackgroundCallHandler();
