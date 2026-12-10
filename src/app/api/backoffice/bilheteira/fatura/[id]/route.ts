import { eq } from "drizzle-orm";
import { currentStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { documentPdfUrl, vendusConfig } from "@/lib/vendus/client";

export const dynamic = "force-dynamic";

/** GET /api/backoffice/bilheteira/fatura/[id] — abre o PDF da fatura no Vendus (ligação temporária). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentStaff())) return new Response("unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const cfg = vendusConfig();
  const [o] = await getDb().select({ doc: orders.vendusDocumentId }).from(orders).where(eq(orders.id, id));
  if (!cfg || !o?.doc) return new Response("not found", { status: 404 });
  try {
    const url = await documentPdfUrl(cfg, o.doc);
    if (!url) return new Response("PDF indisponível", { status: 502 });
    return Response.redirect(url, 302);
  } catch (e) {
    console.error("[bilheteira] PDF da fatura", e);
    return new Response("Não foi possível obter o PDF no Vendus.", { status: 502 });
  }
}
