import { useState } from "react";
import { format, isToday, isYesterday } from "date-fns";
import type { Message, Reaction } from "@chatterbox/shared";
import { Check, CheckCheck, Reply, SmilePlus, MoreVertical, FileText, Download } from "lucide-react";
import { useAuthStore } from "../../stores/authStore";

interface Props {
  message: Message;
  isOwn: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onEdit: (content: string) => void;
  onDelete: () => void;
  otherMemberReadAt?: string;
  otherMemberDeliveredAt?: string;
}

export function MessageBubble({ message, isOwn, onReact, onReply, onEdit, onDelete, otherMemberReadAt, otherMemberDeliveredAt }: Props) {
  const { user } = useAuthStore();
  const [showActions, setShowActions] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });

  // Compute status ticks
  let tickStatus = "sent"; // default sent
  if (isOwn) {
    const msgTime = new Date(message.createdAt).getTime();
    const readTime = otherMemberReadAt ? new Date(otherMemberReadAt).getTime() : 0;
    const delTime = otherMemberDeliveredAt ? new Date(otherMemberDeliveredAt).getTime() : 0;
    
    if (readTime >= msgTime) tickStatus = "read";
    else if (delTime >= msgTime) tickStatus = "delivered";
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setShowContextMenu(true);
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  const closeContextMenu = () => setShowContextMenu(false);

  // Group reactions by emoji
  const groupedReactions = (message.reactions || []).reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <>
      {showContextMenu && (
        <div className="fixed inset-0 z-50 pointer-events-auto" onClick={closeContextMenu}>
          <div 
            className="absolute bg-panel border border-panel-border rounded-xl shadow-2xl py-2 min-w-[150px]"
            style={{ top: contextMenuPos.y, left: contextMenuPos.x }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-800" onClick={() => { onReply(); closeContextMenu(); }}>Reply</button>
            <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-800" onClick={() => { navigator.clipboard.writeText(message.content || ""); closeContextMenu(); }}>Copy Text</button>
            {isOwn && <button className="w-full text-left px-4 py-2 text-sm hover:bg-gray-800 text-red-400" onClick={() => { onDelete(); closeContextMenu(); }}>Unsend</button>}
          </div>
        </div>
      )}

      <div 
        className={`flex group px-4 py-1 relative ${isOwn ? 'justify-end' : 'justify-start'}`}
        onMouseEnter={() => setShowActions(true)}
        onMouseLeave={() => setShowActions(false)}
        onContextMenu={handleContextMenu}
      >
        <div className={`flex flex-col max-w-[80%] md:max-w-[65%] relative`}>
          
          {/* Action Buttons Hover */}
          {showActions && (
            <div className={`absolute top-0 transform -translate-y-1/2 flex items-center gap-1 bg-panel border border-panel-border rounded-full px-2 py-1 shadow-lg z-10 ${isOwn ? '-left-16' : '-right-16'}`}>
              <button title="React" onClick={() => onReact("❤️")} className="p-1 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"><SmilePlus size={14}/></button>
              <button title="Reply" onClick={onReply} className="p-1 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"><Reply size={14}/></button>
              <button title="More" onClick={(e) => handleContextMenu(e as any)} className="p-1 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"><MoreVertical size={14}/></button>
            </div>
          )}

          {/* Bubble */}
          <div className={`relative px-3 pt-2 pb-1.5 rounded-2xl shadow-sm ${
            isOwn 
              ? 'bg-gradient-to-br from-primary to-primary-hover text-white rounded-tr-sm' 
              : 'bg-panel border border-panel-border text-foreground rounded-tl-sm'
          }`}>
            
            {/* WhatsApp Tails */}
            <div className={`absolute top-0 w-3 h-4 ${isOwn ? '-right-1.5 text-primary-hover' : '-left-1.5 text-panel'}`}>
              <svg viewBox="0 0 8 13" width="8" height="13" className="fill-current">
                {isOwn 
                  ? <path d="M5.188 1H0v11.142c0 .873 1.055 1.31 1.672.692L8 6.5 5.188 1z" />
                  : <path d="M2.812 1H8v11.142c0 .873-1.055 1.31-1.672.692L0 6.5 2.812 1z" />
                }
              </svg>
            </div>

            {/* Quoted Message */}
            {message.replyTo && (
              <div className={`mb-2 p-2 rounded-lg text-sm border-l-4 ${isOwn ? 'bg-black/20 border-white/50 text-gray-200' : 'bg-gray-800/50 border-primary text-gray-300'}`}>
                <div className="font-semibold text-xs mb-0.5">{message.replyTo.sender?.username || "Someone"}</div>
                <div className="truncate opacity-80">{message.replyTo.content || "Media"}</div>
              </div>
            )}

            {/* Content Payload */}
            {message.isDeleted ? (
              <span className="italic text-white/60 text-[15px]">🚫 This message was deleted.</span>
            ) : (
              <>
                {/* Images */}
                {message.type === "IMAGE" && message.fileUrl && (
                  <img src={message.fileUrl} alt="upload" className="w-full max-w-sm rounded-xl mb-1 object-cover cursor-pointer hover:opacity-90" />
                )}
                
                {/* Files */}
                {message.type === "FILE" && message.fileUrl && (
                  <a href={message.fileUrl} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-3 p-3 rounded-xl mb-1 ${isOwn ? 'bg-black/20' : 'bg-gray-800'} hover:bg-opacity-80 transition`}>
                    <FileText className="w-8 h-8 opacity-80" />
                    <div className="flex-1 overflow-hidden">
                      <div className="text-sm font-semibold truncate">{message.fileName}</div>
                      <div className="text-xs opacity-70">{(message.fileSize! / 1024).toFixed(1)} KB</div>
                    </div>
                    <Download className="w-5 h-5 opacity-70" />
                  </a>
                )}

                {/* Text Content */}
                {message.content && <p className="text-[15.5px] whitespace-pre-wrap break-words leading-relaxed pl-1 pr-2">{message.content}</p>}
                
                {/* Embedded Datetime & Ticks */}
                <div className={`flex items-center justify-end gap-1 mt-1 shrink-0 ${isOwn ? 'text-white/70' : 'text-gray-500'} text-[11px]`}>
                  {message.isEdited && <span>edited</span>}
                  <span>{format(new Date(message.createdAt), "h:mm a")}</span>
                  {isOwn && (
                    <span className="ml-0.5">
                      {tickStatus === "read" ? <CheckCheck size={14} className="text-blue-400" /> : 
                       tickStatus === "delivered" ? <CheckCheck size={14} /> : 
                       <Check size={14} />}
                    </span>
                  )}
                </div>
              </>
            )}
            
            {/* Reactions */}
            {Object.keys(groupedReactions).length > 0 && (
              <div className={`absolute -bottom-3 ${isOwn ? 'right-2' : 'left-2'} flex items-center gap-1 bg-gray-800 border-2 border-background rounded-full px-1.5 py-0.5 text-xs z-10 shadow-sm`}>
                {Object.entries(groupedReactions).map(([emoji, count]) => (
                  <span key={emoji} className="flex gap-0.5 items-center">
                    <span>{emoji}</span>
                    {count > 1 && <span className="text-[10px] text-gray-300 font-bold">{count}</span>}
                  </span>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </>
  );
}
