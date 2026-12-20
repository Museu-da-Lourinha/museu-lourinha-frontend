import { NextResponse } from "next/server";
import { createSchoolVisit, SchoolVisitInput } from "@/lib/school-visits";

/** POST /api/visitas-escolares — pedido de marcação (formulário em modal da página Visitar). */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = SchoolVisitInput.safeParse(body);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0] ?? "")))].filter(Boolean);
    // Só os nomes dos campos (sem valores), para perceber pedidos recusados nos registos.
    console.warn("[visitas-escolares] pedido recusado", fields.join(","));
    return NextResponse.json({ error: "invalid", fields }, { status: 422 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
  try {
    const r = await createSchoolVisit(parsed.data, ip);
    if ("error" in r) return NextResponse.json(r, { status: r.error === "too-many" ? 429 : 422 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[visitas-escolares]", e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
