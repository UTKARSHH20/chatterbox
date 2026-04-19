"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { fetchApi } from "../../../lib/api";
import { useAuthStore } from "../../../stores/authStore";

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    
    try {
      const res = await fetchApi<{ data: { user: any, accessToken: string } }>("/auth/register", {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({ email, username, password, displayName }),
      });
      
      setAuth(res.data.user, res.data.accessToken);
      toast.success("Account created successfully!");
      router.push("/chat");
    } catch (err: any) {
      toast.error(err.message || "Failed to create account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen w-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm p-8 rounded-2xl glass-panel shadow-2xl relative overflow-hidden">
        
        {/* Decorative flair */}
        <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-primary opacity-20 rounded-full blur-3xl" />
        
        <div className="relative z-10">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Create Account</h1>
            <p className="text-sm text-gray-400">Join ChatterBox today</p>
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
               <label className="text-sm font-medium text-gray-300">Username</label>
               <input 
                 type="text" 
                 required
                 disabled={loading}
                 className="w-full px-4 py-2 rounded-lg glass-input focus:ring-2 focus:ring-primary/50 transition-all"
                 value={username}
                 onChange={(e) => setUsername(e.target.value)}
                 placeholder="unique_username"
               />
            </div>
            
            <div className="space-y-1">
               <label className="text-sm font-medium text-gray-300">Display Name <span className="text-gray-500 text-xs">(optional)</span></label>
               <input 
                 type="text" 
                 disabled={loading}
                 className="w-full px-4 py-2 rounded-lg glass-input focus:ring-2 focus:ring-primary/50 transition-all"
                 value={displayName}
                 onChange={(e) => setDisplayName(e.target.value)}
                 placeholder="John Doe"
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
              {loading ? "Creating Account..." : "Sign Up"}
            </button>
          </form>
          
          <div className="mt-6 text-center text-sm text-gray-400">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:text-primary-hover font-medium">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
