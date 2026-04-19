// ============================================
// User Types
// ============================================
export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeen: string;
  createdAt: string;
}

/** User data safe to expose in API responses (no passwordHash) */
export type PublicUser = Omit<User, "email">;

// ============================================
// Auth Types
// ============================================
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface TokenPayload {
  userId: string;
  email: string;
}

// ============================================
// Conversation Types
// ============================================
export interface Conversation {
  id: string;
  name: string | null;
  isGroup: boolean;
  createdAt: string;
  updatedAt: string;
  members: ConversationMember[];
  lastMessage?: Message | null;
  unreadCount?: number;
}

export interface ConversationMember {
  id: string;
  userId: string;
  conversationId: string;
  role: "ADMIN" | "MEMBER";
  joinedAt: string;
  lastDeliveredAt: string;
  lastReadAt: string;
  user?: PublicUser;
}

export interface Reaction {
  id: string;
  emoji: string;
  userId: string;
  messageId: string;
  createdAt: string;
  user?: PublicUser;
}

// ============================================
// Message Types
// ============================================
export interface Message {
  id: string;
  content: string | null;
  type: "TEXT" | "IMAGE" | "FILE" | "SYSTEM";
  fileUrl: string | null;
  fileName: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  senderId: string;
  conversationId: string;
  replyToId: string | null;
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
  isDeleted: boolean;
  sender?: PublicUser;
  replyTo?: Message | null;
  reactions?: Reaction[];
}

// ============================================
// Socket Event Types
// ============================================
export interface ServerToClientEvents {
  "message:receive": (message: Message) => void;
  "message:updated": (message: Message) => void;
  "message:deleted": (data: { messageId: string; conversationId: string }) => void;
  "message:react": (data: { messageId: string; conversationId: string; reactions: Reaction[] }) => void;
  "message:delivered": (data: { conversationId: string; userId: string; lastDeliveredAt: string }) => void;
  "message:read": (data: { conversationId: string; userId: string; lastReadAt: string }) => void;
  "user:online": (data: { userId: string }) => void;
  "user:offline": (data: { userId: string; lastSeen: string }) => void;
  "typing:start": (data: { userId: string; conversationId: string }) => void;
  "typing:stop": (data: { userId: string; conversationId: string }) => void;
  "conversation:created": (conversation: Conversation) => void;
  "error": (data: { message: string }) => void;
}

export interface ClientToServerEvents {
  "message:send": (data: { conversationId: string; content?: string; type?: Message["type"]; fileUrl?: string; fileName?: string; fileSize?: number; mimeType?: string; replyToId?: string }) => void;
  "message:edit": (data: { messageId: string; content: string }) => void;
  "message:delete": (data: { messageId: string; conversationId: string }) => void;
  "message:react": (data: { messageId: string; conversationId: string; emoji: string }) => void;
  "message:delivered": (data: { conversationId: string }) => void;
  "message:read": (data: { conversationId: string }) => void;
  "typing:start": (data: { conversationId: string }) => void;
  "typing:stop": (data: { conversationId: string }) => void;
  "conversation:join": (data: { conversationId: string }) => void;
  "conversation:leave": (data: { conversationId: string }) => void;
}

// ============================================
// API Response Wrapper
// ============================================
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    cursor?: string;
  };
}
