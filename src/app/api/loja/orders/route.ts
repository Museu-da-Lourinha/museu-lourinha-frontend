import { NextResponse } from "next/server";
import { z } from "zod";
import { SITE_V2 } from "@/lib/features";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { createShopOrder, ShopOrderRejected } from "@/lib/shop/orders.server";
import { shopAccess } from "@/lib/shop/store.server";
import { CartItems } from "@/lib/shop/api-schema";

/**
 * POST /api/loja/orders — cria a encomenda (o stock fica reservado) e devolve o link de pagamento.
 * Preços, stock e portes vêm da base de dados; do browser só se aceitam escolhas.
 */
export const dynamic = "force-dynamic";

const text = (max: number) => z.string().trim().min(1).max(max);
const Body = z
  .object({
    items: CartItems.min(1),
    delivery: z.enum(["envio", "levantamento"]),
    buyer: z.object({
      name: text(120),
      email: z.email().max(200),
      phone: z.string().trim().max(30).optional().or(z.literal("")),
      nif: z
        .string()
        .trim()
        .regex(/^(\d\s*){9}$/)
        .optional()
        .or(z.literal("")),
    }),
    address: z
      .object({
        name: text(120),
        address: text(200),
        address2: z.string().trim().max(200).optional().or(z.literal("")),
        postalCode: text(20),
        city: text(80),
        country: z.string().length(2),
      })
      .optional(),
    adult: z.boolean().optional(),
    note: z.string().max(500).optional(),
    terms: z.literal(true),
    locale: z.enum(["pt", "en"]),
  })
  .refine((b) => b.delivery === "levantamento" || (!!b.address && !!b.buyer.phone), { message: "address" });

function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}

export async function POST(req: Request) {
  if (!SITE_V2 || !(await shopAccess()).visible) return NextResponse.json({ error: "disabled" }, { status: 404 });
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid", errors: [{ code: "invalid" }] }, { status: 400 });
  }
  try {
    const { order, redirectUrl } = await createShopOrder(
      {
        ...body,
        buyer: { ...body.buyer, phone: body.buyer.phone || undefined, nif: body.buyer.nif || undefined },
        address: body.delivery === "envio" ? { ...body.address!, address2: body.address!.address2 || undefined } : undefined,
        clientIp: clientIp(req),
      },
      siteUrl(req),
    );
    return NextResponse.json({ number: order.number, redirectUrl }, { status: 201 });
  } catch (e) {
    if (e instanceof ShopOrderRejected) return NextResponse.json({ error: "rejected", errors: e.errors }, { status: 422 });
    console.error("[loja] criar encomenda falhou", e);
    return NextResponse.json({ error: "payment-unavailable" }, { status: 502 });
  }
}
