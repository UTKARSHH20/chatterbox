"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { fetchApi } from "../../../lib/api";
import { useAuthStore } from "../../../stores/authStore";

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    
    try {
      const res = await fetchApi<{ data: { user: any, accessToken: string } }>("/auth/login", {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({ email, password }),
      });
      
      setAuth(res.data.user, res.data.accessToken);
      toast.success("Welcome back!");
      router.push("/chat");
    } catch (err: any) {
      toast.error(err.message || "Failed to log in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen w-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm p-8 rounded-2xl glass-panel shadow-2xl relative overflow-hidden">
        
        {/* Decorative flair */}
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary opacity-20 rounded-full blur-3xl" />
        
        <div className="relative z-10">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Welcome Back</h1>
            <p className="text-sm text-gray-400">Enter your details to sign in</p>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-300">Email Address</label>
              <input 
                type="email" 
                required
                disabled={loading}
                className="w-full px-4 py-2 rounded-lg glass-input focus:ring-2 focus:ring-primary/50 transition-all"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-300">Password</label>
              <input 
                type="password" 
                required
                disabled={loading}
                className="w-full px-4 py-2 rounded-lg glass-input focus:ring-2 focus:ring-primary/50 transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            
            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground font-medium transition-colors mt-2"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
          
          <div className="mt-6 text-center text-sm text-gray-400">
            Don't have an account?{" "}
            <Link href="/register" className="text-primary hover:text-primary-hover font-medium">
              Sign up
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
