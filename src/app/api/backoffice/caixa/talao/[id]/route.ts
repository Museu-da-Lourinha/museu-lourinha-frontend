import { eq } from "drizzle-orm";
import { currentStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { posSales } from "@/lib/db/schema";
import { documentHtml, vendusConfig } from "@/lib/vendus/client";

export const dynamic = "force-dynamic";

/**
 * GET /api/backoffice/caixa/talao/[id] — talão da fatura (HTML do Vendus) que abre a janela de
 * impressão do browser: escolher a impressora de talões (80 mm). ?via=2 imprime a 2.ª via.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff) return new Response("unauthorized", { status: 401 });
  if (!["caixa.vendas", "caixa.vender"].some((p) => staff.can(p))) return new Response("forbidden", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const cfg = vendusConfig();
  const [s] = await getDb().select({ doc: posSales.vendusDocumentId }).from(posSales).where(eq(posSales.id, id));
  if (!cfg || !s?.doc) return new Response("not found", { status: 404 });
  try {
    const second = new URL(req.url).searchParams.get("via") === "2";
    const html = await documentHtml(cfg, s.doc, second);
    if (!html) return new Response("Talão indisponível", { status: 502 });
    const page = /<html[\s>]/i.test(html)
      ? html.replace(/<\/body>/i, "<script>window.onload=()=>window.print()</script></body>")
      : `<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>Talão</title><style>@page{size:80mm auto;margin:0}body{margin:0;width:80mm}</style></head><body>${html}<script>window.onload=()=>window.print()</script></body></html>`;
    return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[caixa] talão", e);
    return new Response("Não foi possível obter o talão no Vendus.", { status: 502 });
  }
}
