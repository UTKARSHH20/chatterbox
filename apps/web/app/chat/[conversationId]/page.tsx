"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { fetchApi } from "../../../lib/api";
import { socketManager } from "../../../lib/socket";
import { useAuthStore } from "../../../stores/authStore";
import { useChatStore } from "../../../stores/chatStore";
import { MessageBubble } from "../../../components/chat/MessageBubble";
import { ChatInput } from "../../../components/chat/ChatInput";
import type { Conversation, Message } from "@chatterbox/shared";
import { format, isToday, isYesterday } from "date-fns";
import { ArrowDown, Search } from "lucide-react";

export default function ActiveChatPage() {
  const params = useParams();
  const conversationId = params?.conversationId as string;
  const { user } = useAuthStore();
  const { messages, setMessages, addMessage, updateMessage, deleteMessage, updateMemberStatus, setActiveConversation } = useChatStore();
  
  const [loading, setLoading] = useState(true);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Load Initial Data
  useEffect(() => {
    setActiveConversation(conversationId);
    setReplyToMessage(null);
    
    async function loadData() {
      try {
        const [convRes, msgsRes] = await Promise.all([
          fetchApi<{ data: Conversation }>(`/conversations/${conversationId}`),
          fetchApi<{ data: Message[] }>(`/conversations/${conversationId}/messages?limit=50`),
        ]);
        
        setConversation(convRes.data);
        setMessages(conversationId, msgsRes.data.reverse());
      } catch (err) { } 
      finally { setLoading(false); }
    }
    
    loadData();
    return () => setActiveConversation(null);
  }, [conversationId, setActiveConversation, setMessages]);

  // Socket Live Updates
  useEffect(() => {
    const socket = socketManager.getSocket();
    if (!socket || !user) return;

    socket.emit("conversation:join", { conversationId });
    socket.emit("message:read", { conversationId });

    const handleMessage = (msg: Message) => {
      if (msg.conversationId === conversationId) {
        addMessage(conversationId, msg);
        socket.emit("message:read", { conversationId });
      }
    };

    const handleMessageUpdated = (msg: Message) => {
      if (msg.conversationId === conversationId) updateMessage(conversationId, msg);
    };

    const handleMessageDeleted = (data: any) => {
      if (data.conversationId === conversationId) deleteMessage(conversationId, data.messageId);
    };

    const handleMessageReact = (data: any) => {
      if (data.conversationId === conversationId) {
        // Find existing message and inject new reactions
        const existing = useChatStore.getState().messages[conversationId]?.find(m => m.id === data.messageId);
        if (existing) updateMessage(conversationId, { ...existing, reactions: data.reactions });
      }
    };

    const handleMessageRead = (data: any) => {
      if (data.conversationId === conversationId) updateMemberStatus(conversationId, data.userId, data.lastReadAt, data.lastReadAt); // implied delivered too
    };

    const handleMessageDelivered = (data: any) => {
      if (data.conversationId === conversationId) updateMemberStatus(conversationId, data.userId, undefined, data.lastDeliveredAt);
    };

    const handleTypingStart = (data: { userId: string, conversationId: string }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        setTypingUsers(prev => new Set(prev).add(data.userId));
      }
    };

    const handleTypingStop = (data: { userId: string, conversationId: string }) => {
      if (data.conversationId === conversationId) {
        setTypingUsers(prev => {
          const next = new Set(prev);
          next.delete(data.userId);
          return next;
        });
      }
    };

    socket.on("message:receive", handleMessage);
    socket.on("message:updated", handleMessageUpdated);
    socket.on("message:deleted", handleMessageDeleted);
    socket.on("message:react", handleMessageReact);
    socket.on("message:read", handleMessageRead);
    socket.on("message:delivered", handleMessageDelivered);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.emit("conversation:leave", { conversationId });
      socket.off("message:receive", handleMessage);
      socket.off("message:updated", handleMessageUpdated);
      socket.off("message:deleted", handleMessageDeleted);
      socket.off("message:react", handleMessageReact);
      socket.off("message:read", handleMessageRead);
      socket.off("message:delivered", handleMessageDelivered);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
    };
  }, [conversationId, addMessage, updateMessage, deleteMessage, updateMemberStatus, user]);

  // Auto-scroll logic
  useEffect(() => {
    if (!showScrollBottom && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "auto" });
    }
  }, [messages[conversationId], typingUsers.size]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    setShowScrollBottom(false);
  };

  const currentMessages = messages[conversationId] || [];

  const handleEdit = (msgId: string, newContent: string) => {
    socketManager.getSocket()?.emit("message:edit", { messageId: msgId, content: newContent });
  };
  const handleDelete = (msgId: string) => {
    socketManager.getSocket()?.emit("message:delete", { messageId: msgId, conversationId });
  };
  const handleReact = (msgId: string, emoji: string) => {
    socketManager.getSocket()?.emit("message:react", { messageId: msgId, conversationId, emoji });
  };

  if (loading) return <div className="flex-1 flex justify-center items-center text-gray-500">Loading conversation...</div>;
  if (!conversation) return <div className="flex-1 flex justify-center items-center text-gray-500">Conversation not found</div>;

  let title = conversation.name;
  let status = "";
  let otherMemberReadAt = undefined;
  let otherMemberDeliveredAt = undefined;

  if (!conversation.isGroup && user) {
    const other = conversation.members?.find(m => m.userId !== user.id);
    if (other?.user) {
      title = other.user.displayName || other.user.username;
      status = other.user.isOnline ? "Online" : `Last seen ${format(new Date(other.user.lastSeen), "h:mm a")}`;
      otherMemberReadAt = other.lastReadAt;
      otherMemberDeliveredAt = other.lastDeliveredAt;
    }
  }

  const getDateLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    if (isToday(d)) return "Today";
    if (isYesterday(d)) return "Yesterday";
    return format(d, "MMMM d, yyyy");
  };

  return (
    <div className="flex-1 flex flex-col h-full absolute inset-0 bg-[#0f0f13]">
      {/* Header */}
      <header className="h-16 px-6 border-b border-gray-800 flex items-center justify-between glass-panel z-10 sticky top-0 shrink-0">
         <div className="flex items-center gap-3">
           <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold cursor-pointer">
             {title?.charAt(0).toUpperCase()}
             {(!conversation.isGroup && status === "Online") && <div className="absolute w-3 h-3 bg-green-500 border-2 border-panel rounded-full bottom-3 left-10"></div>}
           </div>
           <div>
             <h2 className="font-bold text-lg leading-tight cursor-pointer hover:underline">{title || "Group Chat"}</h2>
             <p className={`text-xs ${status === "Online" ? "text-green-400 font-medium" : "text-gray-400"}`}>{status || `${conversation.members?.length} members`}</p>
           </div>
         </div>
         <button className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition"><Search size={20}/></button>
      </header>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 md:px-8 space-y-4 relative scrollbar-thin" onScroll={handleScroll} ref={scrollContainerRef}>
        {currentMessages.map((msg, idx) => {
          const isOwn = msg.senderId === user?.id;
          const prevMsg = currentMessages[idx - 1];
          const showAvatar = !prevMsg || prevMsg.senderId !== msg.senderId || 
             (new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 5 * 60 * 1000);
          
          let dateSeparator = null;
          if (!prevMsg || new Date(prevMsg.createdAt).toDateString() !== new Date(msg.createdAt).toDateString()) {
            dateSeparator = (
              <div className="flex justify-center my-6 sticky top-2 z-10 opacity-90">
                <span className="text-[11px] font-medium px-3 py-1 bg-gray-800/80 backdrop-blur-md text-gray-300 rounded-lg shadow-sm border border-gray-700">
                  {getDateLabel(msg.createdAt)}
                </span>
              </div>
            );
          }

          return (
            <div key={msg.id}>
              {dateSeparator}
              <MessageBubble 
                message={msg} 
                isOwn={isOwn} 
                onReact={(emoji) => handleReact(msg.id, emoji)}
                onReply={() => setReplyToMessage(msg)}
                onEdit={(content) => handleEdit(msg.id, content)}
                onDelete={() => handleDelete(msg.id)}
                otherMemberReadAt={otherMemberReadAt}
                otherMemberDeliveredAt={otherMemberDeliveredAt}
              />
            </div>
          );
        })}
        
        {typingUsers.size > 0 && (
          <div className="flex items-center gap-2 text-primary text-sm italic pl-4 opacity-90 mb-4 bg-gray-900/50 w-max px-4 py-2 rounded-full border border-gray-800">
            <div className="flex gap-1 mr-1">
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
            </div>
            typing...
          </div>
        )}
        
        <div ref={messagesEndRef} className="h-1" />
      </div>

      {showScrollBottom && (
        <button onClick={scrollToBottom} className="absolute bottom-24 right-6 p-3 bg-gray-800 text-white rounded-full shadow-lg hover:bg-gray-700 z-30 transition border border-gray-600">
          <ArrowDown size={20} />
        </button>
      )}

      {/* Input Form */}
      <ChatInput conversationId={conversationId} replyToMessage={replyToMessage} onClearReply={() => setReplyToMessage(null)} />
    </div>
  );
}
