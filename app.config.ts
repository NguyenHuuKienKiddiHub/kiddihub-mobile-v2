import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Expo app config for KiddiHub V2.
 *
 * Native-only (iOS + Android). All native modules (LiveKit/WebRTC, CallKeep,
 * VoIP push, Firebase messaging, Notifee) ship via config plugins, so this app
 * REQUIRES a custom dev-client — it cannot run in Expo Go.
 *
 * Run `expo prebuild` to (re)generate ios/ and android/ from this config.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'KiddiHub',
  slug: 'kiddihub',
  scheme: 'kiddihub',
  version: '2.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    bundleIdentifier: 'com.kiddihub',
    supportsTablet: true,
    infoPlist: {
      UIBackgroundModes: ['remote-notification', 'voip', 'audio', 'fetch'],
      NSMicrophoneUsageDescription:
        'KiddiHub cần micro để gọi tư vấn qua LiveKit.',
      NSCameraUsageDescription:
        'KiddiHub cần camera để gọi video tư vấn qua LiveKit.',
    },
    entitlements: {
      'aps-environment': 'development',
    },
  },
  android: {
    package: 'com.kiddihub',
    permissions: [
      'INTERNET',
      'RECORD_AUDIO',
      'CAMERA',
      'MODIFY_AUDIO_SETTINGS',
      'BLUETOOTH_CONNECT',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_MICROPHONE',
      'FOREGROUND_SERVICE_PHONE_CALL',
      'USE_FULL_SCREEN_INTENT',
      'POST_NOTIFICATIONS',
      'WAKE_LOCK',
    ],
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-localization',
    'expo-splash-screen',
    '@livekit/react-native',
    '@config-plugins/react-native-webrtc',
    '@config-plugins/react-native-callkeep',
    // VoIP push has no first-party plugin — local plugin lives in ./plugins/withVoipPush.
    './plugins/withVoipPush',
    '@notifee/react-native',
    '@react-native-firebase/app',
    [
      'expo-build-properties',
      {
        ios: { useFrameworks: 'static', deploymentTarget: '15.1' },
        android: { minSdkVersion: 24, compileSdkVersion: 35, targetSdkVersion: 35 },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {},
    eas: {},
  },
});
