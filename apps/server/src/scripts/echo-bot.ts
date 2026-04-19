import { io } from "socket.io-client";

const API_URL = "http://localhost:3001/api";
const WS_URL = "http://localhost:3001";

async function runBot() {
  console.log("🤖 Starting Echo Bot Initialization...");

  let token = "";
  let botId = "";

  // 1. Try to register or login
  const email = "bot@chatterbox.local";
  const password = "securepassword123";

  try {
    const regRes = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        username: "EchoBot",
        password,
        displayName: "🤖 Auto-Reply Bot",
      }),
    });

    if (!regRes.ok) {
      // Probably already exists, let's login
      const loginRes = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await loginRes.json();
      token = data.data.accessToken;
      botId = data.data.user.id;
      console.log("✔️ Echo Bot logged in successfully.");
    } else {
      const data = await regRes.json();
      token = data.data.accessToken;
      botId = data.data.user.id;
      console.log("✔️ Echo Bot registered successfully.");
    }
  } catch (err) {
    console.error("❌ Bot failed to auth:", err);
    return;
  }

  // 2. Connect via Socket
  const socket = io(WS_URL, {
    auth: { token },
    transports: ["websocket"],
  });

  socket.on("connect", () => {
    console.log("⚡ Echo Bot connected to WebSocket!");
  });

  socket.on("message:receive", async (msg: any) => {
    // Don't reply to ourselves
    if (msg.senderId === botId) return;

    console.log(`📥 Bot received message from ${msg.sender?.username}:`, msg.content);
    
    // Join the room context properly to type and send
    socket.emit("conversation:join", { conversationId: msg.conversationId });
    
    // Simulate thinking/typing
    socket.emit("typing:start", { conversationId: msg.conversationId });

    setTimeout(() => {
      // Send a reply
      const replies = [
        `Beep boop! I received: "${msg.content}"`,
        "That is fascinating. Tell me more!",
        "Are you testing my capabilities? They are working perfectly.",
        "01001000 01100101 01101100 01101100 01101111! (Hello!)",
      ];
      const randomReply = replies[Math.floor(Math.random() * replies.length)];

      socket.emit("typing:stop", { conversationId: msg.conversationId });
      socket.emit("message:send", {
        conversationId: msg.conversationId,
        content: randomReply,
        type: "TEXT"
      });
      
      console.log(`📤 Bot replied: ${randomReply}`);
    }, 2000);
  });

  socket.on("error", (err: any) => {
    console.error("Bot Socket Error:", err);
  });
}

runBot().catch(console.error);
