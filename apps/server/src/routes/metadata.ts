import { FastifyInstance, FastifyPluginAsync } from "fastify";
import * as cheerio from "cheerio";

export const metadataRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.get("/preview", async (request, reply) => {
    if (!(request as any).user) {
      return reply.code(401).send({ success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } });
    }

    const { url } = request.query as { url?: string };
    if (!url) {
      return reply.code(400).send({ success: false, error: { code: "BAD_REQUEST", message: "URL is required" } });
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 sec timeout

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "ChatterBoxBot/1.0" }
      });
      clearTimeout(timeoutId);

      const html = await response.text();
      const $ = cheerio.load(html);

      const title = $('meta[property="og:title"]').attr('content') || $('title').text() || "";
      const description = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || "";
      const image = $('meta[property="og:image"]').attr('content') || "";

      return reply.send({
        success: true,
        data: {
          title: title.trim(),
          description: description.trim(),
          image: image.trim(),
          url
        }
      });
    } catch (err) {
      // Return silent fail to avoid breaking the chat if a link is just bad
      return reply.send({
        success: true,
        data: { title: "", description: "", image: "", url }
      });
    }
  });
};
