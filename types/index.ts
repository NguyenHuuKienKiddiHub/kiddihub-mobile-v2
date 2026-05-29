/** Shared domain types. Ported from legacy src/types/{conversation,user,notification}.ts. */

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  schools?: { id: string; name: string }[];
}

export type UserRole = 'consultant' | 'parent';

export interface ConversationItem {
  _id: string;
  conversationId: string;
  recipientName: string;
  lastMessage?: string;
  updatedAt: number;
  unread?: boolean;
  schoolId?: string;
}

export interface ChatMessage {
  _id: string;
  conversationId: string;
  text: string;
  senderId: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  data?: Record<string, unknown>;
}
