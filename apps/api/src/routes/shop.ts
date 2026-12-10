import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import { createShopInvoice, listShop } from "../services/shop.js";

const invoiceBody = z.object({
  sku: z.string().min(1),
});

export async function shopRoutes(app: FastifyInstance) {
  app.get("/shop", async () => listShop());

  app.post("/shop/invoice", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = invoiceBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await createShopInvoice(userId, parsed.data.sku);
    if ("error" in result) {
      if (result.telegramDetail) {
        request.log.warn(
          { sku: parsed.data.sku, detail: result.telegramDetail },
          "createInvoiceLink failed",
        );
      }
      const code =
        result.error === "bot_not_configured"
          ? 503
          : result.error === "invoice_failed"
            ? 502
            : 404;
      return reply.code(code).send({ error: result.error });
    }
    return result;
  });
}