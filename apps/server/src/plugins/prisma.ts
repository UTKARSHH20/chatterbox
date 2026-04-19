import { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { PrismaClient } from "@prisma/client";

// Extend Fastify's type system so `app.prisma` is typed everywhere
declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

async function prisma(app: FastifyInstance) {
  const prisma = new PrismaClient({
    log:
      process.env.NODE_ENV !== "production"
        ? ["query", "info", "warn", "error"]
        : ["error"],
  });

  // Connect on startup
  await prisma.$connect();
  app.log.info("✅ Database connected");

  // Make prisma available as app.prisma
  app.decorate("prisma", prisma);

  // Disconnect on shutdown
  app.addHook("onClose", async () => {
    await prisma.$disconnect();
    app.log.info("Database disconnected");
  });
}

// fp() ensures the plugin is not scoped — prisma is available globally
export const prismaPlugin = fp(prisma, {
  name: "prisma",
});
