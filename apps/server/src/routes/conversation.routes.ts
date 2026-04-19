import { FastifyInstance } from "fastify";
import { requireAuth } from "../plugins/auth.js";
import { Errors } from "../lib/errors.js";
import {
  createConversationSchema,
  addMemberSchema,
} from "../schemas/conversation.schema.js";

export async function conversationRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);

  // ────────────────────────────────────────
  // POST /api/conversations
  // ────────────────────────────────────────
  app.post<{ Body: unknown }>(
    "/api/conversations",
    async (request, reply) => {
      const parsed = createConversationSchema.safeParse(request.body);
      if (!parsed.success) {
        throw Errors.badRequest(parsed.error.errors[0].message);
      }

      const { memberIds, name, isGroup } = parsed.data;
      const allMemberIds = [...new Set([request.userId, ...memberIds])];

      // For DMs, check if a conversation already exists between these 2 users
      if (!isGroup && allMemberIds.length === 2) {
        const existing = await app.prisma.conversation.findFirst({
          where: {
            isGroup: false,
            AND: allMemberIds.map((id) => ({
              members: { some: { userId: id } },
            })),
          },
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    username: true,
                    displayName: true,
                    avatarUrl: true,
                    isOnline: true,
                    lastSeen: true,
                  },
                },
              },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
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
            },
          },
        });

        if (existing) {
          return reply.send({
            success: true,
            data: {
              ...existing,
              lastMessage: existing.messages[0] || null,
            },
          });
        }
      }

      const conversation = await app.prisma.conversation.create({
        data: {
          name: isGroup ? name : null,
          isGroup: isGroup || allMemberIds.length > 2,
          members: {
            create: allMemberIds.map((userId, i) => ({
              userId,
              role: i === 0 ? "ADMIN" : "MEMBER",
            })),
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatarUrl: true,
                  isOnline: true,
                  lastSeen: true,
                },
              },
            },
          },
        },
      });

      return reply.status(201).send({
        success: true,
        data: { ...conversation, lastMessage: null },
      });
    }
  );

  // ────────────────────────────────────────
  // GET /api/conversations
  // ────────────────────────────────────────
  app.get("/api/conversations", async (request, reply) => {
    const conversations = await app.prisma.conversation.findMany({
      where: {
        members: { some: { userId: request.userId } },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
                isOnline: true,
                lastSeen: true,
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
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
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Compute unread counts & flatten lastMessage
    const withMeta = await Promise.all(
      conversations.map(async (conv) => {
        const membership = conv.members.find(
          (m) => m.userId === request.userId
        );
        const unreadCount = membership
          ? await app.prisma.message.count({
              where: {
                conversationId: conv.id,
                createdAt: { gt: membership.lastReadAt },
                senderId: { not: request.userId },
              },
            })
          : 0;

        return {
          ...conv,
          lastMessage: conv.messages[0] || null,
          messages: undefined,
          unreadCount,
        };
      })
    );

    return reply.send({ success: true, data: withMeta });
  });

  // ────────────────────────────────────────
  // GET /api/conversations/:id
  // ────────────────────────────────────────
  app.get<{ Params: { id: string } }>(
    "/api/conversations/:id",
    async (request, reply) => {
      const conversation = await app.prisma.conversation.findFirst({
        where: {
          id: request.params.id,
          members: { some: { userId: request.userId } },
        },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatarUrl: true,
                  isOnline: true,
                  lastSeen: true,
                },
              },
            },
          },
        },
      });

      if (!conversation) {
        throw Errors.notFound("Conversation");
      }

      return reply.send({ success: true, data: conversation });
    }
  );

  // ────────────────────────────────────────
  // POST /api/conversations/:id/members
  // ────────────────────────────────────────
  app.post<{ Params: { id: string }; Body: unknown }>(
    "/api/conversations/:id/members",
    async (request, reply) => {
      const parsed = addMemberSchema.safeParse(request.body);
      if (!parsed.success) {
        throw Errors.badRequest(parsed.error.errors[0].message);
      }

      const conversation = await app.prisma.conversation.findFirst({
        where: {
          id: request.params.id,
          isGroup: true,
          members: { some: { userId: request.userId, role: "ADMIN" } },
        },
      });

      if (!conversation) {
        throw Errors.forbidden(
          "Only group admins can add members"
        );
      }

      // Check if already a member
      const existing = await app.prisma.conversationMember.findFirst({
        where: {
          conversationId: conversation.id,
          userId: parsed.data.userId,
        },
      });

      if (existing) {
        throw Errors.conflict("User is already a member");
      }

      await app.prisma.conversationMember.create({
        data: {
          conversationId: conversation.id,
          userId: parsed.data.userId,
          role: "MEMBER",
        },
      });

      return reply.status(201).send({ success: true });
    }
  );
}
