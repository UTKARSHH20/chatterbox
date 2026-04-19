"use client";

import { useEffect } from "react";
import { useAuthStore } from "../../stores/authStore";
import { socketManager } from "../../lib/socket";

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      socketManager.connect();
    } else {
      socketManager.disconnect();
    }

    return () => {
      // We don't necessarily want to disconnect on unmount of the provider,
      // as it wraps the whole app, but for safety in dev mode strict effects.
      if (process.env.NODE_ENV === "development") {
        // Optional strict mode cleanup if needed
      }
    };
  }, [isAuthenticated]);

  return <>{children}</>;
}
