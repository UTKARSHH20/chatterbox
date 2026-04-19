import { create } from "zustand";
import type { Conversation, Message } from "@chatterbox/shared";

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>; // conversationId -> messages array
  setConversations: (conversations: Conversation[]) => void;
  setActiveConversation: (id: string | null) => void;
  addMessage: (conversationId: string, message: Message) => void;
  setMessages: (conversationId: string, messages: Message[]) => void;
  updateMessage: (conversationId: string, updatedMsg: Message) => void;
  deleteMessage: (conversationId: string, messageId: string) => void;
  updateMemberStatus: (conversationId: string, userId: string, lastReadAt?: string, lastDeliveredAt?: string) => void;
  updateConversationLastMessage: (conversationId: string, message: Message) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  setConversations: (conversations) => set({ conversations }),
  setActiveConversation: (id) => set({ activeConversationId: id }),
  addMessage: (conversationId, message) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: [message, ...(state.messages[conversationId] || [])],
      },
    })),
  setMessages: (conversationId, messages) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: messages,
      },
    })),
  updateMessage: (conversationId, updatedMsg) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: (state.messages[conversationId] || []).map((msg) =>
          msg.id === updatedMsg.id ? { ...msg, ...updatedMsg } : msg
        ),
      },
    })),
  deleteMessage: (conversationId, messageId) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: (state.messages[conversationId] || []).map((msg) => 
          msg.id === messageId ? { ...msg, isDeleted: true, content: "🚫 This message was deleted.", fileUrl: null } : msg
        ),
      },
    })),
  updateMemberStatus: (conversationId, userId, lastReadAt, lastDeliveredAt) =>
    set((state) => ({
      conversations: state.conversations.map((conv) => {
        if (conv.id !== conversationId) return conv;
        return {
          ...conv,
          members: conv.members?.map(m => 
            m.userId === userId 
              ? { ...m, lastReadAt: lastReadAt || m.lastReadAt, lastDeliveredAt: lastDeliveredAt || m.lastDeliveredAt || m.lastReadAt } 
              : m
          )
        };
      })
    })),
  updateConversationLastMessage: (conversationId, message) =>
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversationId ? { ...conv, lastMessage: message, updatedAt: message.createdAt } : conv
      ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    })),
}));
