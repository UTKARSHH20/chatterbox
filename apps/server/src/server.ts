import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import { createServer } from "http";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import path from "path";
import { prismaPlugin } from "./plugins/prisma.js";
import { authMiddleware } from "./plugins/auth.js";
import { errorHandlerPlugin } from "./lib/errors.js";
import { authRoutes } from "./routes/auth.routes.js";
import { userRoutes } from "./routes/user.routes.js";
import { conversationRoutes } from "./routes/conversation.routes.js";
import { messageRoutes } from "./routes/message.routes.js";
import { uploadRoutes } from "./routes/upload.js";
import { metadataRoutes } from "./routes/metadata.js";
import { initSocketIO } from "./socket/index.js";

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || "0.0.0.0";

async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.NODE_ENV === "production" ? "info" : "debug",
      transport:
        process.env.NODE_ENV !== "production"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
  });

  // --- Plugins ---
  await app.register(errorHandlerPlugin);
  await app.register(cors, {
    origin: ["http://localhost:3000", "http://10.29.7.185:3000"],
    credentials: true,
  });
  await app.register(cookie);
  
  // File uploads
  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024, // 25MB
    }
  });

  // Serve uploads directory statically
  await app.register(fastifyStatic, {
    root: path.join(process.cwd(), 'uploads'),
    prefix: '/uploads/',
  });

  await app.register(prismaPlugin);
  await app.register(authMiddleware);

  // --- Health Check ---
  app.get("/health", async () => {
    return { status: "ok", timestamp: new Date().toISOString() };
  });

  // --- API Root ---
  app.get("/api", async () => {
    return {
      name: "ChatterBox API",
      version: "1.0.0",
      docs: "/api/docs",
    };
  });

  // --- Routes ---
  await app.register(authRoutes);
  await app.register(userRoutes);
  await app.register(conversationRoutes);
  await app.register(messageRoutes);
  await app.register(uploadRoutes, { prefix: "/api/upload" });
  await app.register(metadataRoutes, { prefix: "/api/metadata" });

  return app;
}

async function main() {
  const app = await buildApp();

  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`🚀 Server running at http://${HOST}:${PORT}`);

    // Attach Socket.IO to the underlying Node http server
    const httpServer = app.server;
    initSocketIO(httpServer, app.prisma);
    app.log.info("⚡ Socket.IO attached");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();

export { buildApp };
