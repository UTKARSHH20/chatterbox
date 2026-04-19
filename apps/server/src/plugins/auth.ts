import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import fp from "fastify-plugin";
import { verifyAccessToken } from "../lib/jwt.js";
import { Errors } from "../lib/errors.js";

// Extend Fastify request type
declare module "fastify" {
  interface FastifyRequest {
    userId: string;
  }
}

async function authPlugin(app: FastifyInstance) {
  app.decorateRequest("userId", "");
}

export const authMiddleware = fp(authPlugin, { name: "auth-middleware" });

/** PreHandler hook — attach to protected routes */
export async function requireAuth(
  request: FastifyRequest,
  _reply: FastifyReply
) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw Errors.unauthorized("Missing or invalid authorization header");
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyAccessToken(token);
    request.userId = payload.userId;
  } catch {
    throw Errors.unauthorized("Invalid or expired token");
  }
}
