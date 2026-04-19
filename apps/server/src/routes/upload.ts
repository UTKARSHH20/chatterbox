import { FastifyInstance, FastifyPluginAsync } from "fastify";
import fs from "fs";
import path from "path";
import util from "util";
import { pipeline } from "stream";
import crypto from "crypto";

const pump = util.promisify(pipeline);

export const uploadRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Ensure the uploads directory exists
  const uploadDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  app.post("/", async (request, reply) => {
    // Requires authentication to upload files
    if (!(request as any).user) {
      return reply.code(401).send({ success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } });
    }

    const data = await request.file();
    if (!data) {
      return reply.code(400).send({ success: false, error: { code: "BAD_REQUEST", message: "No file uploaded" } });
    }

    // Generate unique file name
    const ext = path.extname(data.filename) || "";
    const uniqueHash = crypto.randomBytes(16).toString("hex");
    const newFilename = `${uniqueHash}${ext}`;
    const filePath = path.join(uploadDir, newFilename);

    // Save the file
    await pump(data.file, fs.createWriteStream(filePath));

    // Determine the stat to return accurate file size
    const stat = fs.statSync(filePath);

    // Construct the public URL
    const fileUrl = `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || `http://${process.env.HOST || "0.0.0.0"}:3001`}/uploads/${newFilename}`;

    return reply.code(201).send({
      success: true,
      data: {
        fileUrl,
        fileName: data.filename,
        fileSize: stat.size,
        mimeType: data.mimetype,
      },
    });
  });
};
