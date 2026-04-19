import { FastifyInstance } from "fastify";
import { requireAuth } from "../plugins/auth.js";
import { Errors } from "../lib/errors.js";
import { z } from "zod";

const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  avatarUrl: z.string().url().optional(),
});

export async function userRoutes(app: FastifyInstance) {
  // All user routes require auth
  app.addHook("preHandler", requireAuth);

  // ────────────────────────────────────────
  // GET /api/users/search?q=
  // ────────────────────────────────────────
  app.get<{ Querystring: { q?: string } }>(
    "/api/users/search",
    async (request, reply) => {
      const query = (request.query.q || "").trim();
      if (query.length < 2) {
        return reply.send({ success: true, data: [] });
      }

      const users = await app.prisma.user.findMany({
        where: {
          AND: [
            { id: { not: request.userId } },
            {
              OR: [
                { username: { contains: query, mode: "insensitive" } },
                { displayName: { contains: query, mode: "insensitive" } },
              ],
            },
          ],
        },
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          isOnline: true,
          lastSeen: true,
        },
        take: 20,
      });

      return reply.send({ success: true, data: users });
    }
  );

  // ────────────────────────────────────────
  // GET /api/users/:id
  // ────────────────────────────────────────
  app.get<{ Params: { id: string } }>(
    "/api/users/:id",
    async (request, reply) => {
      const user = await app.prisma.user.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          isOnline: true,
          lastSeen: true,
          createdAt: true,
        },
      });

      if (!user) {
        throw Errors.notFound("User");
      }

      return reply.send({ success: true, data: user });
    }
  );

  // ────────────────────────────────────────
  // PATCH /api/users/me
  // ────────────────────────────────────────
  app.patch<{ Body: unknown }>("/api/users/me", async (request, reply) => {
    const parsed = updateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      throw Errors.badRequest(parsed.error.errors[0].message);
    }

    const user = await app.prisma.user.update({
      where: { id: request.userId },
      data: parsed.data,
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isOnline: true,
        lastSeen: true,
        createdAt: true,
      },
    });

    return reply.send({ success: true, data: user });
  });
}
