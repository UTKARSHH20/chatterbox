import { io, Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@chatterbox/shared";
import { useAuthStore } from "../stores/authStore";

const SOCKET_URL = process.env.NEXT_PUBLIC_WS_URL || "http://localhost:3001";

type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

class SocketManager {
  private socket: AppSocket | null = null;

  connect() {
    if (this.socket?.connected) return;

    const token = useAuthStore.getState().accessToken;
    if (!token) return;

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket"],
      reconnection: true,
      withCredentials: true,
    });

    this.socket.on("connect", () => {
      console.log("Socket connected:", this.socket?.id);
    });

    this.socket.on("disconnect", () => {
      console.log("Socket disconnected");
    });
    
    // Listen for auth errors and handle token expiration/refresh if needed
    this.socket.on("connect_error", (err) => {
        console.error("Socket connection error:", err.message);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket(): AppSocket | null {
    return this.socket;
  }
}

export const socketManager = new SocketManager();
