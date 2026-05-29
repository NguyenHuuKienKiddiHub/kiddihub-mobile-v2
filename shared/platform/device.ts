import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * Device/app identity helpers. Replaces react-native-device-info usage that the
 * legacy incomingCallService relied on for VoIP token registration.
 */
export const device = {
  os: Platform.OS,
  isIOS: Platform.OS === 'ios',
  isAndroid: Platform.OS === 'android',
  bundleId: Application.applicationId ?? 'com.kiddihub',
  async uniqueId(): Promise<string> {
    if (Platform.OS === 'android') {
      return Application.getAndroidId() ?? 'unknown';
    }
    return (await Application.getIosIdForVendorAsync()) ?? 'unknown';
  },
  modelName: Device.modelName,
};
