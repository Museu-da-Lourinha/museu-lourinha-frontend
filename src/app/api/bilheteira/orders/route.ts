import { NextResponse } from "next/server";
import { z } from "zod";
import { OWN_SHOP } from "@/lib/bilheteira/catalog";
import { OrderRejected, createOrder } from "@/lib/bilheteira/orders.server";
import { siteUrl } from "@/lib/bilheteira/site-url";

/**
 * POST /api/bilheteira/orders — cria a encomenda (lugares reservados) e devolve
 * o link da página de pagamento. Preços, regras e lotação vêm do catálogo no
 * servidor; do browser só se aceitam escolhas.
 */

const Body = z.object({
  product: z.string().max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  session: z.string().regex(/^\d{2}:\d{2}$/),
  quantities: z.record(z.string().max(20), z.number().int().min(0).max(100)),
  people: z.record(z.string().max(20), z.number().int().min(0).max(100)).optional(),
  buyer: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.email().max(200),
    nif: z
      .string()
      .trim()
      .regex(/^(\d\s*){9}$/)
      .optional()
      .or(z.literal("")),
  }),
  terms: z.literal(true),
  locale: z.enum(["pt", "en"]),
});

/** IP do cliente (na Vercel, o primeiro de x-forwarded-for é o do visitante). */
function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}

export async function POST(req: Request) {
  if (!OWN_SHOP) return NextResponse.json({ error: "disabled" }, { status: 404 });

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid", errors: [{ code: "invalid" }] }, { status: 400 });
  }

  try {
    const { order, redirectUrl } = await createOrder(
      { ...body, buyer: { ...body.buyer, nif: body.buyer.nif || undefined }, clientIp: clientIp(req) },
      siteUrl(req),
    );
    return NextResponse.json({ number: order.number, redirectUrl }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderRejected) return NextResponse.json({ error: "rejected", errors: e.errors }, { status: 422 });
    console.error("[bilheteira] criar encomenda falhou", e);
    return NextResponse.json({ error: "payment-unavailable" }, { status: 502 });
  }
}
