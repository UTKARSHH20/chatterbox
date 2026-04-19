import { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

// Common error factories
export const Errors = {
  badRequest: (message: string) => new AppError(400, "BAD_REQUEST", message),
  unauthorized: (message = "Unauthorized") =>
    new AppError(401, "UNAUTHORIZED", message),
  forbidden: (message = "Forbidden") =>
    new AppError(403, "FORBIDDEN", message),
  notFound: (resource = "Resource") =>
    new AppError(404, "NOT_FOUND", `${resource} not found`),
  conflict: (message: string) => new AppError(409, "CONFLICT", message),
  internal: (message = "Internal server error") =>
    new AppError(500, "INTERNAL_ERROR", message),
};

async function errorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: any, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      });
    }

    // Fastify validation errors
    if (error.validation) {
      return reply.status(400).send({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
        },
      });
    }

    // Unknown errors
    app.log.error(error);
    return reply.status(500).send({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : error.message,
      },
    });
  });
}

export const errorHandlerPlugin = fp(errorHandler, {
  name: "error-handler",
});
