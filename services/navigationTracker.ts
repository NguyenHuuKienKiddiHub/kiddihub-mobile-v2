/**
 * Tracks the current route / conversation so foreground push notifications can
 * be suppressed for the thread the user is already viewing. Ports the legacy
 * `navigationService`. Fed by hooks/useNotificationTracker (usePathname/params).
 * See specs/011.
 */
class NavigationTracker {
  private currentConversationId: string | null = null;

  setCurrentConversation(id: string | null): void {
    this.currentConversationId = id;
  }

  shouldDisplayNotification(conversationId: string | undefined): boolean {
    if (!conversationId) return true;
    return conversationId !== this.currentConversationId;
  }
}

export const navigationTracker = new NavigationTracker();
