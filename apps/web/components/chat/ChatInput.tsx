"use client";

import { useState, useRef, useEffect } from "react";
import { socketManager } from "../../lib/socket";
import { useAuthStore } from "../../stores/authStore";
import { Smile, Paperclip, Send, Camera, File as FileIcon, X } from "lucide-react";
import EmojiPicker, { Theme } from 'emoji-picker-react';
import imageCompression from 'browser-image-compression';

interface Props {
  conversationId: string;
  replyToMessage?: any;
  onClearReply?: () => void;
}

export function ChatInput({ conversationId, replyToMessage, onClearReply }: Props) {
  const { user } = useAuthStore();
  const [content, setContent] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);

  // Close popups on click outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
        setShowEmoji(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [content]);

  const handleType = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    
    const socket = socketManager.getSocket();
    if (!socket) return;
    if (!isTyping) {
      setIsTyping(true);
      socket.emit("typing:start", { conversationId });
    }
    if ((window as any).typingTimeout) clearTimeout((window as any).typingTimeout);
    (window as any).typingTimeout = setTimeout(() => {
      setIsTyping(false);
      socket.emit("typing:stop", { conversationId });
    }, 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  const onEmojiClick = (emojiData: any) => {
    setContent(prev => prev + emojiData.emoji);
    setShowEmoji(false);
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!content.trim()) return;

    const socket = socketManager.getSocket();
    if (!socket) return;

    socket.emit("message:send", {
      conversationId,
      content: content.trim(),
      replyToId: replyToMessage?.id || null
    });

    setContent("");
    setIsTyping(false);
    clearTimeout((window as any).typingTimeout);
    socket.emit("typing:stop", { conversationId });
    if (onClearReply) onClearReply();
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const uploadMedia = async (file: File, type: "IMAGE" | "FILE") => {
    try {
      setIsUploading(true);
      setShowAttach(false);
      setUploadProgress(10);

      let fileToUpload = file;
      if (type === "IMAGE") {
        const options = {
          maxSizeMB: 1,
          maxWidthOrHeight: 1920,
          useWebWorker: true,
          onProgress: (p: number) => setUploadProgress(10 + Math.floor(p * 0.4)) // 10% to 50%
        };
        fileToUpload = await imageCompression(file, options);
      }

      setUploadProgress(60);

      const formData = new FormData();
      formData.append("file", fileToUpload);

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${apiUrl}/upload`, {
        method: "POST",
        body: formData,
        // Assuming cookie auth is handled automatically via browser credentials or we need to pass token
      });
      setUploadProgress(90);

      if (!res.ok) throw new Error("Upload failed");
      const { data } = await res.json();

      const socket = socketManager.getSocket();
      socket?.emit("message:send", {
        conversationId,
        type,
        fileUrl: data.fileUrl,
        fileName: data.fileName,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        replyToId: replyToMessage?.id || null
      });

      if (onClearReply) onClearReply();
    } catch (err) {
      console.error(err);
      alert("Failed to upload file");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
        uploadMedia(file, "IMAGE");
      } else {
        uploadMedia(file, "FILE");
      }
    }
  };

  return (
    <div className="relative p-3 bg-panel border-t border-panel-border z-20" onDragOver={e => e.preventDefault()} onDrop={handleDrop}>
      
      {/* Upload Progress Overlay */}
      {isUploading && (
        <div className="absolute inset-x-0 -top-1 h-1 bg-gray-800">
          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
        </div>
      )}

      {/* Reply Preview */}
      {replyToMessage && (
        <div className="mb-2 p-2 bg-black/20 border-l-4 border-primary rounded-r-lg flex justify-between items-center ml-2 mr-2">
          <div className="truncate text-sm flex-1">
            <span className="font-bold text-primary-hover block text-xs">{replyToMessage.sender?.username}</span>
            <span className="text-gray-300">{replyToMessage.content || "Media"}</span>
          </div>
          <button onClick={onClearReply} className="p-1 hover:bg-white/10 rounded-full text-gray-400"><X size={16}/></button>
        </div>
      )}

      <div className="flex items-end gap-2 max-w-5xl mx-auto relative">
        
        {/* Actions Left */}
        <div className="flex items-center gap-1 mb-1 relative" ref={emojiRef}>
          <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-2.5 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition">
            <Smile size={22} />
          </button>
          
          {showEmoji && (
            <div className="absolute bottom-12 left-0 z-50 shadow-2xl rounded-xl overflow-hidden border border-gray-700">
              <EmojiPicker theme={Theme.DARK} onEmojiClick={onEmojiClick} previewConfig={{ showPreview: false }} />
            </div>
          )}

          <div className="relative">
            <button type="button" onClick={() => setShowAttach(!showAttach)} className="p-2.5 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition">
              <Paperclip size={22} />
            </button>
            {showAttach && (
              <div className="absolute bottom-12 left-0 bg-panel border border-panel-border rounded-xl shadow-2xl p-2 w-48 z-50 flex flex-col gap-1">
                <button type="button" onClick={() => { setShowAttach(false); imageInputRef.current?.click(); }} className="flex items-center gap-3 w-full p-2 hover:bg-gray-800 rounded-lg text-sm text-left">
                  <div className="bg-purple-500/20 text-purple-400 p-2 rounded-full"><Camera size={18}/></div> Photo / Video
                </button>
                <button type="button" onClick={() => { setShowAttach(false); fileInputRef.current?.click(); }} className="flex items-center gap-3 w-full p-2 hover:bg-gray-800 rounded-lg text-sm text-left">
                  <div className="bg-blue-500/20 text-blue-400 p-2 rounded-full"><FileIcon size={18}/></div> File / Document
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Hidden Inputs */}
        <input type="file" ref={imageInputRef} accept="image/*,video/*" className="hidden" onChange={(e) => e.target.files && uploadMedia(e.target.files[0], "IMAGE")} />
        <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => e.target.files && uploadMedia(e.target.files[0], "FILE")} />

        {/* Textbox */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleType}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          rows={1}
          className="flex-1 px-4 py-3 bg-black/40 border border-gray-800/50 rounded-2xl focus:outline-none focus:ring-1 focus:ring-primary/50 text-[15px] text-foreground resize-none scrollbar-tiny"
        />

        {/* Send Button */}
        <div className="mb-1">
          <button 
            type="button"
            onClick={handleSend}
            disabled={!content.trim() || isUploading}
            className={`w-[46px] h-[46px] flex-shrink-0 rounded-full flex items-center justify-center transition-all duration-300 shadow-md ${content.trim() ? 'bg-primary text-white hover:bg-primary-hover hover:scale-105' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}`}
          >
            <Send size={18} className={content.trim() ? "ml-0.5" : ""} />
          </button>
        </div>

      </div>
    </div>
  );
}
