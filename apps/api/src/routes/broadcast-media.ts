import type { FastifyInstance } from "fastify";
import { readBroadcastMedia } from "../services/admin-broadcast-media.js";

export async function broadcastMediaRoutes(app: FastifyInstance) {
  app.get("/broadcast-media/:filename", async (request, reply) => {
    const filename = (request.params as { filename: string }).filename;
    const file = await readBroadcastMedia(filename);
    if (!file) {
      return reply.code(404).send({ error: "not_found" });
    }
    return reply
      .header("Cache-Control", "public, max-age=86400")
      .type(file.contentType)
      .send(file.buf);
  });
}