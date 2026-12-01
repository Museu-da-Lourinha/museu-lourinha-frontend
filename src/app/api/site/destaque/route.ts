import { NextResponse } from "next/server";
import { activeHighlight } from "@/lib/site/highlights";

/**
 * GET /api/site/destaque?locale=pt — destaque ativo para o pop-up da homepage
 * (editado no backoffice → Site → Destaques). Sem destaque: { highlight: null }.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const locale = new URL(req.url).searchParams.get("locale") === "en" ? "en" : "pt";
  try {
    const highlight = await activeHighlight(locale);
    return NextResponse.json({ highlight }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    console.error("[site] destaque", e);
    return NextResponse.json({ highlight: null });
  }
}
