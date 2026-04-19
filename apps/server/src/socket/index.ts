import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { PrismaClient } from "@prisma/client";
import { verifyAccessToken } from "../lib/jwt.js";
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from "@chatterbox/shared";

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface AuthSocket extends TypedSocket {
  userId?: string;
}

export function initSocketIO(httpServer: HttpServer, prisma: PrismaClient) {
  const io: TypedServer = new Server(httpServer, {
    cors: {
      origin: ["http://localhost:3000", "http://10.29.7.185:3000"],
      credentials: true,
    },
    pingTimeout: 60000,
  });

  // ── Auth middleware ──────────────────────
  io.use((socket: AuthSocket, next) => {
    const token =
      socket.handshake.auth.token ||
      socket.handshake.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const payload = verifyAccessToken(token);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  // ── Connection handler ──────────────────
  io.on("connection", async (socket: AuthSocket) => {
    const userId = socket.userId!;
    console.log(`🔌 User connected: ${userId}`);

    // Set user online
    await prisma.user.update({
      where: { id: userId },
      data: { isOnline: true },
    });

    // Join all conversation rooms
    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    });
    for (const m of memberships) {
      socket.join(`conv:${m.conversationId}`);
    }

    // Broadcast online status
    socket.broadcast.emit("user:online", { userId });

    // ── message:send ──────────────────────
    socket.on("message:send", async (data) => {
      try {
        const { conversationId, content, type, fileUrl, fileName, fileSize, mimeType, replyToId } = data;

        // Verify membership
        const membership = await prisma.conversationMember.findFirst({
          where: { conversationId, userId },
        });
        if (!membership) {
          socket.emit("error", { message: "Not a member" });
          return;
        }

        const message = await prisma.message.create({
          data: {
            content,
            type: type || "TEXT",
            senderId: userId,
            conversationId,
            fileUrl,
            fileName,
            fileSize,
            mimeType,
            replyToId
          },
          include: {
            sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
            reactions: true,
            replyTo: { include: { sender: { select: { id: true, username: true } } } }
          },
        });

        // Touch conversation
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        });

        // Broadcast to everyone in the room (including sender)
        io.to(`conv:${conversationId}`).emit("message:receive", message as any);
      } catch (err) {
        console.error("message:send error", err);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // ── message:edit ──────────────────────
    socket.on("message:edit", async (data) => {
      try {
        const message = await prisma.message.findUnique({
          where: { id: data.messageId },
        });
        if (!message || message.senderId !== userId) {
          socket.emit("error", { message: "Cannot edit this message" });
          return;
        }

        const updated = await prisma.message.update({
          where: { id: data.messageId },
          data: { content: data.content, isEdited: true },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
          },
        });

        io.to(`conv:${message.conversationId}`).emit(
          "message:updated",
          updated as any
        );
      } catch (err) {
        console.error("message:edit error", err);
        socket.emit("error", { message: "Failed to edit message" });
      }
    });

    // ── message:delete ────────────────────
    socket.on("message:delete", async (data) => {
      try {
        const message = await prisma.message.findUnique({
          where: { id: data.messageId },
        });
        if (!message || message.senderId !== userId) {
          socket.emit("error", { message: "Cannot delete this message" });
          return;
        }

        await prisma.message.update({
          where: { id: data.messageId },
          data: { isDeleted: true, content: "🚫 This message was deleted.", fileUrl: null, fileName: null },
        });

        io.to(`conv:${message.conversationId}`).emit("message:deleted", {
          messageId: data.messageId,
          conversationId: message.conversationId,
        });
      } catch (err) {
        console.error("message:delete error", err);
        socket.emit("error", { message: "Failed to delete message" });
      }
    });

    // ── message:read ──────────────────────
    socket.on("message:read", async (data) => {
      try {
        const now = new Date();
        await prisma.conversationMember.updateMany({
          where: { conversationId: data.conversationId, userId },
          data: { lastReadAt: now, lastDeliveredAt: now },
        });
        socket.to(`conv:${data.conversationId}`).emit("message:read", {
          conversationId: data.conversationId,
          userId,
          lastReadAt: now.toISOString()
        });
      } catch (err) {
        console.error("message:read error", err);
      }
    });

    // ── message:delivered ─────────────────
    socket.on("message:delivered", async (data) => {
      try {
        const now = new Date();
        await prisma.conversationMember.updateMany({
          where: { conversationId: data.conversationId, userId },
          data: { lastDeliveredAt: now },
        });
        socket.to(`conv:${data.conversationId}`).emit("message:delivered", {
          conversationId: data.conversationId,
          userId,
          lastDeliveredAt: now.toISOString()
        });
      } catch (err) {}
    });

    // ── message:react ─────────────────────
    socket.on("message:react", async (data) => {
      try {
        const existing = await prisma.reaction.findUnique({
          where: {
            userId_messageId_emoji: {
              userId,
              messageId: data.messageId,
              emoji: data.emoji
            }
          }
        });

        if (existing) {
          await prisma.reaction.delete({ where: { id: existing.id } });
        } else {
          await prisma.reaction.create({
            data: { userId, messageId: data.messageId, emoji: data.emoji }
          });
        }

        const reactions = await prisma.reaction.findMany({
          where: { messageId: data.messageId },
          include: { user: { select: { id: true, username: true, displayName: true } } }
        });

        io.to(`conv:${data.conversationId}`).emit("message:react", {
          messageId: data.messageId,
          conversationId: data.conversationId,
          reactions: reactions as any
        });
      } catch (err) {
        console.error("message:react error", err);
      }
    });

    // ── typing ────────────────────────────
    socket.on("typing:start", (data) => {
      socket
        .to(`conv:${data.conversationId}`)
        .emit("typing:start", { userId, conversationId: data.conversationId });
    });

    socket.on("typing:stop", (data) => {
      socket
        .to(`conv:${data.conversationId}`)
        .emit("typing:stop", { userId, conversationId: data.conversationId });
    });

    // ── conversation:join ─────────────────
    socket.on("conversation:join", (data) => {
      socket.join(`conv:${data.conversationId}`);
    });

    socket.on("conversation:leave", (data) => {
      socket.leave(`conv:${data.conversationId}`);
    });

    // ── Disconnect ────────────────────────
    socket.on("disconnect", async () => {
      console.log(`🔌 User disconnected: ${userId}`);
      const now = new Date();

      await prisma.user.update({
        where: { id: userId },
        data: { isOnline: false, lastSeen: now },
      });

      socket.broadcast.emit("user:offline", {
        userId,
        lastSeen: now.toISOString(),
      });
    });
  });

  return io;
}
