import { NextResponse, type NextRequest } from "next/server";
import { searchSite } from "@/lib/search";

/** Sugestões da caixa de pesquisa da navegação: GET /api/pesquisa?q=…&locale=pt */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  const locale = req.nextUrl.searchParams.get("locale") === "en" ? "en" : "pt";
  const hits = await searchSite(locale, q);
  return NextResponse.json(
    { total: hits.length, hits: hits.slice(0, 6) },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
