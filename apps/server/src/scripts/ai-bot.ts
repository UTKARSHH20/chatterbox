import { io } from "socket.io-client";
import * as readline from "readline";

const API_URL = process.env.API_URL || "http://localhost:3001/api";
const WS_URL = process.env.WS_URL || "http://localhost:3001";

// ───────────────────────────────────────────
// 1. PLACEHOLDER AI INTEGRATION
// Replace this function with your actual ChatGPT/Claude logic.
// ───────────────────────────────────────────
async function getAIResponse(message: string): Promise<string> {
  console.log(`[AI Thinking...] Processing user message: "${message}"`);
  
  // Simulate AI network latency
  await new Promise((resolve) => setTimeout(resolve, 1500));
  
  // Placeholder AI Prompt / Reply Logic
  return `This is a simulated AI response to: "${message}". Replace the getAIResponse() function with your LLM prompt!`;
}

// ───────────────────────────────────────────
// 2. AI BOT CLIENT SETUP
// ───────────────────────────────────────────
async function runAIBot() {
  console.log("🤖 Initializing AI Bot Infrastructure...");

  let token = "";
  let botId = "";
  const email = "ai@chatterbox.local";
  const password = "securepassword123";

  // Register or Login the AI Bot User
  try {
    const regRes = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        username: "AIAssistant",
        password,
        displayName: "🤖 AI Assistant",
      }),
    });

    if (!regRes.ok) {
      const loginRes = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await loginRes.json();
      token = data.data.accessToken;
      botId = data.data.user.id;
      console.log("✔️ AI Bot logged in successfully.");
    } else {
      const data = await regRes.json();
      token = data.data.accessToken;
      botId = data.data.user.id;
      console.log("✔️ AI Bot registered successfully.");
    }
  } catch (err) {
    console.error("❌ AI Bot failed to authenticate:", err);
    return;
  }

  // Connect to the WebSocket Server
  const socket = io(WS_URL, {
    auth: { token },
    transports: ["websocket"],
  });

  socket.on("connect", () => {
    console.log("⚡ AI Bot connected to WebSocket and is now listening for messages!");
  });

  // ───────────────────────────────────────────
  // 3. MESSAGE EVENT HANDLING
  // ───────────────────────────────────────────
  socket.on("message:receive", async (msg: any) => {
    // Ignore our own messages
    if (msg.senderId === botId) return;

    // Join the conversational context
    socket.emit("conversation:join", { conversationId: msg.conversationId });
    
    // Show user the AI is typing
    socket.emit("typing:start", { conversationId: msg.conversationId });

    try {
      // Fetch AI response
      const aiResponseText = await getAIResponse(msg.content);

      // Stop typing indicator
      socket.emit("typing:stop", { conversationId: msg.conversationId });
      
      // Emit the AI response back to the real-time server
      socket.emit("message:send", {
        conversationId: msg.conversationId,
        content: aiResponseText,
        type: "TEXT"
      });
      
      console.log(`📤 AI replied: ${aiResponseText}`);
    } catch (error) {
      console.error("AI Generation Error:", error);
      socket.emit("typing:stop", { conversationId: msg.conversationId });
    }
  });

  socket.on("error", (err: any) => {
    console.error("AI Bot Socket Error:", err);
  });
}

runAIBot().catch(console.error);
