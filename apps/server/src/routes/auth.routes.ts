import { FastifyInstance } from "fastify";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../lib/jwt.js";
import { Errors } from "../lib/errors.js";
import { requireAuth } from "../plugins/auth.js";
import type { AuthResponse, ApiResponse, User } from "@chatterbox/shared";

export async function authRoutes(app: FastifyInstance) {
  // ────────────────────────────────────────
  // POST /api/auth/register
  // ────────────────────────────────────────
  app.post<{ Body: unknown }>("/api/auth/register", async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      throw Errors.badRequest(parsed.error.errors[0].message);
    }

    const { email, username, password, displayName } = parsed.data;

    // Check uniqueness
    const existing = await app.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });

    if (existing) {
      const field = existing.email === email ? "Email" : "Username";
      throw Errors.conflict(`${field} is already taken`);
    }

    const passwordHash = await hashPassword(password);

    const user = await app.prisma.user.create({
      data: { email, username, passwordHash, displayName },
    });

    const tokenPayload = { userId: user.id, email: user.email };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    reply.setCookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth/refresh",
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    const userResponse: User = {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      isOnline: user.isOnline,
      lastSeen: user.lastSeen.toISOString(),
      createdAt: user.createdAt.toISOString(),
    };

    const response: ApiResponse<AuthResponse> = {
      success: true,
      data: { user: userResponse, accessToken },
    };

    return reply.status(201).send(response);
  });

  // ────────────────────────────────────────
  // POST /api/auth/login
  // ────────────────────────────────────────
  app.post<{ Body: unknown }>("/api/auth/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw Errors.badRequest(parsed.error.errors[0].message);
    }

    const { email, password } = parsed.data;

    const user = await app.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw Errors.unauthorized("Invalid email or password");
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw Errors.unauthorized("Invalid email or password");
    }

    // Set online
    await app.prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true },
    });

    const tokenPayload = { userId: user.id, email: user.email };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    reply.setCookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth/refresh",
      maxAge: 7 * 24 * 60 * 60,
    });

    const userResponse: User = {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      isOnline: true,
      lastSeen: user.lastSeen.toISOString(),
      createdAt: user.createdAt.toISOString(),
    };

    const response: ApiResponse<AuthResponse> = {
      success: true,
      data: { user: userResponse, accessToken },
    };

    return reply.send(response);
  });

  // ────────────────────────────────────────
  // POST /api/auth/refresh
  // ────────────────────────────────────────
  app.post("/api/auth/refresh", async (request, reply) => {
    const token = (request.cookies as Record<string, string>).refreshToken;
    if (!token) {
      throw Errors.unauthorized("No refresh token");
    }

    try {
      const payload = verifyRefreshToken(token);

      const user = await app.prisma.user.findUnique({
        where: { id: payload.userId },
      });
      if (!user) {
        throw Errors.unauthorized("User not found");
      }

      const tokenPayload = { userId: user.id, email: user.email };
      const accessToken = signAccessToken(tokenPayload);
      const refreshToken = signRefreshToken(tokenPayload);

      reply.setCookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/auth/refresh",
        maxAge: 7 * 24 * 60 * 60,
      });

      return reply.send({
        success: true,
        data: { accessToken },
      });
    } catch {
      throw Errors.unauthorized("Invalid refresh token");
    }
  });

  // ────────────────────────────────────────
  // GET /api/auth/me  (protected)
  // ────────────────────────────────────────
  app.get(
    "/api/auth/me",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const user = await app.prisma.user.findUnique({
        where: { id: request.userId },
      });

      if (!user) {
        throw Errors.notFound("User");
      }

      const userResponse: User = {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen.toISOString(),
        createdAt: user.createdAt.toISOString(),
      };

      return reply.send({
        success: true,
        data: userResponse,
      });
    }
  );
}
