import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import { SocketProvider } from "../components/providers/SocketProvider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "ChatterBox",
  description: "Production-grade real-time chat application",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} antialiased`}>
        <SocketProvider>
          {children}
          <Toaster 
            position="bottom-right" 
            toastOptions={{ 
              style: { 
                background: "var(--panel)", 
                color: "var(--foreground)", 
                border: "1px solid var(--panel-border)" 
              } 
            }} 
          />
        </SocketProvider>
      </body>
    </html>
  );
}
