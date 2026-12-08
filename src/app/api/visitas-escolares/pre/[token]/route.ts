import { NextResponse } from "next/server";
import { prebookingPrefill } from "@/lib/school-prebookings";

/** GET /api/visitas-escolares/pre/<token> — dados de uma pré-reserva para preencher o formulário. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await prebookingPrefill(token).catch(() => null);
  if (!data) return NextResponse.json({ error: "not-found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
