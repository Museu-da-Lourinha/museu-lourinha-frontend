import { eq } from "drizzle-orm";
import { currentStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { posSales } from "@/lib/db/schema";
import { documentPdf, pdfResponse, vendusConfig } from "@/lib/vendus/client";

export const dynamic = "force-dynamic";

/** GET /api/backoffice/caixa/fatura/[id] — abre o PDF (A4) da fatura de uma venda da receção. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff) return new Response("unauthorized", { status: 401 });
  if (!["caixa.vendas", "caixa.vender"].some((p) => staff.can(p))) return new Response("forbidden", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const cfg = vendusConfig();
  const [s] = await getDb().select({ doc: posSales.vendusDocumentId }).from(posSales).where(eq(posSales.id, id));
  if (!cfg || !s?.doc) return new Response("not found", { status: 404 });
  try {
    const doc = await documentPdf(cfg, Number(s.doc));
    if (!doc) return new Response("PDF indisponível", { status: 502 });
    return pdfResponse(doc);
  } catch (e) {
    console.error("[caixa] PDF da fatura", e);
    return new Response("Não foi possível obter o PDF no Vendus.", { status: 502 });
  }
}
