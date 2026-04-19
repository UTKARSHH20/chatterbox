import type { Conversation } from "@chatterbox/shared";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useAuthStore } from "../../stores/authStore";

interface Props {
  conversation: Conversation;
  isActive: boolean;
}

export function ConversationItem({ conversation, isActive }: Props) {
  const currentUser = useAuthStore((state) => state.user);
  
  // Determine display name and avatar (for DMs)
  let displayName = conversation.name;
  let avatarChar = "G"; // Group
  let isOnline = false;

  if (!conversation.isGroup && currentUser) {
    const otherMember = conversation.members?.find((m) => m.userId !== currentUser.id);
    if (otherMember?.user) {
      displayName = otherMember.user.displayName || otherMember.user.username;
      avatarChar = displayName.charAt(0).toUpperCase();
      isOnline = otherMember.user.isOnline;
    }
  }

  const lastMsg = conversation.lastMessage;
  let previewText = "No messages yet";
  
  if (lastMsg) {
    if (lastMsg.type === "TEXT") previewText = lastMsg.content || "";
    if (lastMsg.type === "IMAGE") previewText = "🖼️ Image";
    if (lastMsg.type === "FILE") previewText = "📄 File";
  }

  return (
    <Link href={`/chat/${conversation.id}`}>
      <div className={`p-3 rounded-xl cursor-pointer transition-all flex gap-3 ${isActive ? 'bg-primary/20 border border-primary/30' : 'hover:bg-panel-hover border border-transparent'}`}>
        
        {/* Avatar */}
        <div className="relative">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-white shadow-inner ${conversation.isGroup ? 'bg-gray-700' : 'bg-primary'}`}>
            {avatarChar}
          </div>
          {!conversation.isGroup && isOnline && (
            <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-success rounded-full border-2 border-panel shadow-sm"></div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex justify-between items-baseline mb-1">
            <h3 className="font-semibold text-sm truncate pr-2">{displayName || "Unknown Chat"}</h3>
            {lastMsg && (
              <span className="text-[10px] text-gray-500 whitespace-nowrap">
                {formatDistanceToNow(new Date(lastMsg.createdAt), { addSuffix: true })}
              </span>
            )}
          </div>
          
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-400 truncate pr-2">{previewText}</p>
            {!!conversation.unreadCount && conversation.unreadCount > 0 && (
              <span className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {conversation.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
