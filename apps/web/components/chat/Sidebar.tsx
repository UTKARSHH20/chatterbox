"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useChatStore } from "../../stores/chatStore";
import { ConversationItem } from "./ConversationItem";
import { socketManager } from "../../lib/socket";

export function Sidebar() {
  const params = useParams();
  const router = useRouter();
  const activeId = params?.conversationId as string;
  
  const { conversations, setConversations, updateConversationLastMessage } = useChatStore();
  
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Load initial conversations
  useEffect(() => {
    async function load() {
      try {
        const res = await fetchApi<{ data: any[] }>("/conversations");
        setConversations(res.data);
      } catch (err) {
        console.error("Failed to load conversations", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [setConversations]);

  // Listen for real-time updates to update sidebar
  useEffect(() => {
    const socket = socketManager.getSocket();
    if (!socket) return;
    
    // Request permission once
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }

    const handleNewMessage = (msg: any) => {
      // Update sidebar preview
      updateConversationLastMessage(msg.conversationId, msg);
      
      // Don't notify for our own messages
      const { user } = useAuthStore.getState();
      if (msg.senderId !== user?.id) {
        // Only notify if not in the active chat viewing it right now
        if (activeId !== msg.conversationId || document.hidden) {
          try {
            const audio = new Audio('/notification.mp3');
            audio.volume = 0.5;
            audio.play().catch(e => console.log("Audio play blocked by browser", e));
            
            if ("Notification" in window && Notification.permission === "granted") {
              const body = msg.content || (msg.type === "IMAGE" ? "📷 Image" : "📄 File");
              new Notification("New message on ChatterBox", { 
                body,
                icon: "/favicon.ico"
              });
            }
          } catch (err) {}
        }
      }
    };

    socket.on("message:receive", handleNewMessage);
    
    return () => {
      socket.off("message:receive", handleNewMessage);
    };
  }, [updateConversationLastMessage, activeId]);

  // Search users functionality
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetchApi<{ data: any[] }>(`/users/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res.data);
      } catch (err) {
        // ignore
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function handleStartChat(userId: string) {
    try {
      const res = await fetchApi<{ data: any }>("/conversations", {
        method: "POST",
        body: JSON.stringify({ memberIds: [userId], isGroup: false })
      });
      
      // Refresh list to show new chat, then navigate
      const updatedList = await fetchApi<{ data: any[] }>("/conversations");
      setConversations(updatedList.data);
      
      setSearchQuery("");
      router.push(`/chat/${res.data.id}`);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-transparent">
      <div className="p-4 border-b border-panel-border">
        <input 
          type="text" 
          placeholder="Search users or chats..." 
          className="w-full px-4 py-2 rounded-lg glass-input text-sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {searchQuery ? (
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 px-2">Users Found</h4>
            {searching ? (
              <div className="text-sm text-gray-400 px-2">Searching...</div>
            ) : searchResults.length === 0 ? (
              <div className="text-sm text-gray-400 px-2">No users found</div>
            ) : (
              searchResults.map((user) => (
                <div 
                  key={user.id} 
                  onClick={() => handleStartChat(user.id)}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-panel-border cursor-pointer transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold">
                    {(user.displayName || user.username).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{user.displayName || user.username}</div>
                    <div className="text-xs text-gray-400">@{user.username}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : loading ? (
          <div className="text-center p-4 text-sm text-gray-500">Loading...</div>
        ) : conversations.length === 0 ? (
          <div className="text-center p-4 text-sm text-gray-500">No conversations yet</div>
        ) : (
          conversations.map((conv) => (
            <ConversationItem 
              key={conv.id} 
              conversation={conv} 
              isActive={activeId === conv.id} 
            />
          ))
        )}
      </div>
    </div>
  );
}
