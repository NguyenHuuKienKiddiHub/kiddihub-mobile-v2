/**
 * Local Expo config plugin for react-native-voip-push-notification.
 *
 * There is NO first-party / community Expo plugin for VoIP push, so this local
 * plugin reproduces what the legacy bare project did in AppDelegate.swift:
 *   - add the PushKit ("voip") + remote-notification background modes (iOS)
 *   - register the PushKit registry + RNVoipPushNotification delegate hooks
 *   - bridge to RNCallKeep (CallKit) when backgrounded/killed; dismiss CallKit
 *     and show an in-app Alert when foreground
 *
 * See specs/010 (incoming-call-handling) for the full requirements. This is a
 * stub: the AppDelegate mods are applied via withAppDelegate/withInfoPlist
 * during `expo prebuild`.
 *
 * @param {import('@expo/config-plugins').ExpoConfig} config
 */
const { withInfoPlist } = require('@expo/config-plugins');

function withVoipPush(config) {
  return withInfoPlist(config, (cfg) => {
    const modes = new Set(cfg.modResults.UIBackgroundModes ?? []);
    modes.add('voip');
    modes.add('remote-notification');
    cfg.modResults.UIBackgroundModes = Array.from(modes);
    return cfg;
  });
  // TODO(spec 010): add withAppDelegate mod to wire PKPushRegistry + RNVoipPushNotification + RNCallKeep.
}

module.exports = withVoipPush;
