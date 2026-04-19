import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@chatterbox/shared";
import { socketManager } from "../lib/socket";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, accessToken: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      setAuth: (user, accessToken) => {
        set({ user, accessToken, isAuthenticated: true });
        // Connect socket when authenticated
        socketManager.connect();
      },
      logout: () => {
        set({ user: null, accessToken: null, isAuthenticated: false });
        // Disconnect socket on logout
        socketManager.disconnect();
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ accessToken: state.accessToken, user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);
