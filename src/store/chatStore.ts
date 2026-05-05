import { create } from 'zustand';
import type { ConversationSummary, DecryptedMessage } from '../api/types';

interface ChatState {
  conversations: ConversationSummary[];
  activeUserId: string | null;
  messages: Record<string, DecryptedMessage[]>;
  unreadCounts: Record<string, number>;
  setConversations: (convos: ConversationSummary[]) => void;
  upsertConversation: (convo: ConversationSummary) => void;
  setActiveUser: (userId: string | null) => void;
  setMessages: (peerId: string, msgs: DecryptedMessage[]) => void;
  appendMessage: (peerId: string, msg: DecryptedMessage) => void;
  replaceMessage: (peerId: string, tempId: string, msg: DecryptedMessage) => void;
  removeMessage: (peerId: string, id: string) => void;
  clearUnread: (peerId: string) => void;
  incrementUnread: (peerId: string) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeUserId: null,
  messages: {},
  unreadCounts: {},

  setConversations(convos) {
    set({ conversations: convos });
  },

  upsertConversation(convo) {
    const existing = get().conversations;
    const idx = existing.findIndex((c) => c.user_id === convo.user_id);
    if (idx === -1) {
      set({ conversations: [convo, ...existing] });
    } else {
      const updated = [...existing];
      updated[idx] = convo;
      updated.sort(
        (a, b) =>
          new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime(),
      );
      set({ conversations: updated });
    }
  },

  setActiveUser(userId) {
    set({ activeUserId: userId });
    if (userId) {
      set((s) => ({ unreadCounts: { ...s.unreadCounts, [userId]: 0 } }));
    }
  },

  setMessages(peerId, msgs) {
    set((s) => ({ messages: { ...s.messages, [peerId]: msgs } }));
  },

  appendMessage(peerId, msg) {
    set((s) => {
      const existing = s.messages[peerId] ?? [];
      if (existing.some((m) => m.id === msg.id)) return s;
      return { messages: { ...s.messages, [peerId]: [...existing, msg] } };
    });
  },

  replaceMessage(peerId, tempId, msg) {
    set((s) => {
      const existing = s.messages[peerId] ?? [];
      const updated = existing.map((m) => (m.id === tempId ? msg : m));
      return { messages: { ...s.messages, [peerId]: updated } };
    });
  },

  removeMessage(peerId, id) {
    set((s) => {
      const existing = s.messages[peerId] ?? [];
      return { messages: { ...s.messages, [peerId]: existing.filter((m) => m.id !== id) } };
    });
  },

  clearUnread(peerId) {
    set((s) => ({ unreadCounts: { ...s.unreadCounts, [peerId]: 0 } }));
  },

  incrementUnread(peerId) {
    set((s) => ({
      unreadCounts: {
        ...s.unreadCounts,
        [peerId]: (s.unreadCounts[peerId] ?? 0) + 1,
      },
    }));
  },
}));
