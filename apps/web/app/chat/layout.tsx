"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "../../stores/authStore";

import { Sidebar } from "../../components/chat/Sidebar";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("theme") || "dark";
    setTheme(saved);
    document.documentElement.setAttribute('data-theme', saved);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  useEffect(() => {
    if (mounted && !isAuthenticated) {
      router.push("/login");
    }
  }, [mounted, isAuthenticated, router]);

  if (!mounted || !isAuthenticated) {
    return <div className="h-screen w-screen bg-background flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="flex h-screen w-screen bg-background text-foreground overflow-hidden">
      {/* Sidebar: Conversation List */}
      <aside className="w-[340px] border-r border-panel-border bg-panel flex flex-col flex-shrink-0 relative z-20 shadow-2xl">
        <div className="h-16 border-b border-panel-border flex items-center justify-between px-6 font-bold text-xl glass-panel shadow-sm">
          <span className="bg-gradient-to-r from-primary to-primary-hover bg-clip-text text-transparent">ChatterBox</span>
          <button onClick={toggleTheme} className="text-gray-400 hover:text-white transition">
            {theme === "dark" ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            )}
          </button>
        </div>
        
        <Sidebar />

        <div className="h-16 border-t border-panel-border flex items-center px-4 gap-3 glass-panel">
           <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-hover flex items-center justify-center text-white font-bold shadow-md">
             {(user?.displayName || user?.username || "?").charAt(0).toUpperCase()}
           </div>
           <div className="flex-1 overflow-hidden">
             <div className="text-sm font-semibold truncate">{user?.displayName || user?.username}</div>
             <div className="text-xs text-gray-400">@{user?.username}</div>
           </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-background relative z-10">
        {children}
      </main>
    </div>
  );
}
