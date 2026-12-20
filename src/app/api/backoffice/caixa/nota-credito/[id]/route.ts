import { eq } from "drizzle-orm";
import { currentStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { creditNotes } from "@/lib/db/schema";
import { documentPdf, pdfResponse, vendusConfig } from "@/lib/vendus/client";

export const dynamic = "force-dynamic";

/** GET /api/backoffice/caixa/nota-credito/[id] — abre o PDF da nota de crédito no Vendus. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff) return new Response("unauthorized", { status: 401 });
  if (!["caixa.vendas", "bilheteira.encomendas"].some((p) => staff.can(p))) return new Response("forbidden", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const cfg = vendusConfig();
  const [n] = await getDb().select({ doc: creditNotes.vendusDocumentId }).from(creditNotes).where(eq(creditNotes.id, id));
  if (!cfg || !n?.doc) return new Response("not found", { status: 404 });
  try {
    const doc = await documentPdf(cfg, Number(n.doc));
    if (!doc) return new Response("PDF indisponível", { status: 502 });
    return pdfResponse(doc);
  } catch (e) {
    console.error("[caixa] PDF da nota de crédito", e);
    return new Response("Não foi possível obter o PDF no Vendus.", { status: 502 });
  }
}
