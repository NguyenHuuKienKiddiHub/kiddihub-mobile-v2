import type { UserProfile } from '@/types';

/**
 * Cross-platform incoming-call bridge singleton. KEPT from the legacy app,
 * de-Reduxed. See specs/010 (highest-risk migration).
 *
 *  - iOS: PushKit (background/killed) → RNCallKeep (CallKit) + VoIP push token
 *  - Android: @notifee/react-native CALL notification + FCM background handler
 *  - cold-start accept replay via storage (pending calls / accept intent)
 */
class IncomingCallService {
  setLocalActor(_profile: UserProfile): void {
    // TODO(spec 010): derive actor (consultants:<id> | schools:<id>) for accept flow.
  }

  async replayPendingCalls(): Promise<void> {
    // TODO(spec 010): read+clear pending incoming calls from storage, register in store.
  }

  async tryProcessPendingAccept(): Promise<void> {
    // TODO(spec 010): auto-accept if user tapped "answer" before actor was ready.
  }
}

export const incomingCallService = new IncomingCallService();
