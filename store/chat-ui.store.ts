import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

/**
 * UI-only slice of the legacy conversationsSlice. The server-side normalized
 * cache (byId/bySchool/byConsultant) is GONE — that data now lives in TanStack
 * Query (see hooks/useSchoolConversations, useMessages). Only ephemeral UI
 * state belongs here.
 */
export interface CurrentSchool {
  id: string;
  name: string;
  slugName?: string;
  avatar?: string;
}

interface ChatUIState {
  currentSchool: CurrentSchool | null;
  currentConsultant: { id: string; name: string } | null;
  /** conversationId -> isTyping (peer typing indicator) */
  typingByConversation: Record<string, boolean>;
  /** conversationId -> draft text */
  draftByConversation: Record<string, string>;
  setCurrentSchool: (s: CurrentSchool | null) => void;
  setCurrentConsultant: (c: { id: string; name: string } | null) => void;
  setTyping: (conversationId: string, isTyping: boolean) => void;
  setDraft: (conversationId: string, text: string) => void;
}

export const useChatUIStore = create<ChatUIState>()(
  immer((set) => ({
    currentSchool: null,
    currentConsultant: null,
    typingByConversation: {},
    draftByConversation: {},
    setCurrentSchool: (s) =>
      set((st) => {
        st.currentSchool = s;
      }),
    setCurrentConsultant: (c) =>
      set((st) => {
        st.currentConsultant = c;
      }),
    setTyping: (id, isTyping) =>
      set((st) => {
        st.typingByConversation[id] = isTyping;
      }),
    setDraft: (id, text) =>
      set((st) => {
        st.draftByConversation[id] = text;
      }),
  })),
);
