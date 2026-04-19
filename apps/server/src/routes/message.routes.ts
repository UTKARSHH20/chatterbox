import { FastifyInstance } from "fastify";
import { requireAuth } from "../plugins/auth.js";
import { Errors } from "../lib/errors.js";
import {
  sendMessageSchema,
  editMessageSchema,
  paginationSchema,
} from "../schemas/message.schema.js";

export async function messageRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // ────────────────────────────────────────
  // GET /api/conversations/:id/messages
  // ────────────────────────────────────────
  app.get<{ Params: { id: string }; Querystring: Record<string, string> }>(
    "/api/conversations/:id/messages",
    async (request, reply) => {
      const { id: conversationId } = request.params;

      // Verify membership
      const membership = await app.prisma.conversationMember.findFirst({
        where: { conversationId, userId: request.userId },
      });
      if (!membership) {
        throw Errors.forbidden("You are not a member of this conversation");
      }

      const pagination = paginationSchema.parse(request.query);

      const messages = await app.prisma.message.findMany({
        where: { conversationId },
        ...(pagination.cursor
          ? { cursor: { id: pagination.cursor }, skip: 1 }
          : {}),
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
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

      // Update lastReadAt
      await app.prisma.conversationMember.update({
        where: { id: membership.id },
        data: { lastReadAt: new Date() },
      });

      const nextCursor =
        messages.length === pagination.limit
          ? messages[messages.length - 1].id
          : undefined;

      return reply.send({
        success: true,
        data: messages,
        meta: { cursor: nextCursor, limit: pagination.limit },
      });
    }
  );

  // ────────────────────────────────────────
  // POST /api/conversations/:id/messages
  // ────────────────────────────────────────
  app.post<{ Params: { id: string }; Body: unknown }>(
    "/api/conversations/:id/messages",
    async (request, reply) => {
      const { id: conversationId } = request.params;

      const membership = await app.prisma.conversationMember.findFirst({
        where: { conversationId, userId: request.userId },
      });
      if (!membership) {
        throw Errors.forbidden("You are not a member of this conversation");
      }

      const parsed = sendMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        throw Errors.badRequest(parsed.error.errors[0].message);
      }

      const message = await app.prisma.message.create({
        data: {
          content: parsed.data.content,
          type: parsed.data.type,
          senderId: request.userId,
          conversationId,
        },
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

      // Touch conversation updatedAt
      await app.prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return reply.status(201).send({ success: true, data: message });
    }
  );

  // ────────────────────────────────────────
  // PATCH /api/messages/:id
  // ────────────────────────────────────────
  app.patch<{ Params: { id: string }; Body: unknown }>(
    "/api/messages/:id",
    async (request, reply) => {
      const message = await app.prisma.message.findUnique({
        where: { id: request.params.id },
      });

      if (!message) {
        throw Errors.notFound("Message");
      }
      if (message.senderId !== request.userId) {
        throw Errors.forbidden("You can only edit your own messages");
      }

      const parsed = editMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        throw Errors.badRequest(parsed.error.errors[0].message);
      }

      const updated = await app.prisma.message.update({
        where: { id: message.id },
        data: { content: parsed.data.content, isEdited: true },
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

      return reply.send({ success: true, data: updated });
    }
  );

  // ────────────────────────────────────────
  // DELETE /api/messages/:id
  // ────────────────────────────────────────
  app.delete<{ Params: { id: string } }>(
    "/api/messages/:id",
    async (request, reply) => {
      const message = await app.prisma.message.findUnique({
        where: { id: request.params.id },
      });

      if (!message) {
        throw Errors.notFound("Message");
      }
      if (message.senderId !== request.userId) {
        throw Errors.forbidden("You can only delete your own messages");
      }

      await app.prisma.message.update({
        where: { id: message.id },
        data: { isDeleted: true, content: null },
      });

      return reply.send({ success: true });
    }
  );
}
