import { NextResponse } from "next/server";
import { z } from "zod";
import { SITE_V2 } from "@/lib/features";
import { quoteCart } from "@/lib/shop/orders.server";
import { CartItems } from "@/lib/shop/api-schema";

/** POST /api/loja/quote — carrinho com preços, stock e portes atuais (calculados no servidor). */
export const dynamic = "force-dynamic";

const Body = z.object({
  items: CartItems,
  delivery: z.enum(["envio", "levantamento"]),
  country: z.string().length(2).optional(),
  postalCode: z.string().max(20).optional(),
});

export async function POST(req: Request) {
  if (!SITE_V2) return NextResponse.json({ error: "disabled" }, { status: 404 });
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const q = await quoteCart(body);
  delete q.zoneName;
  return NextResponse.json(q, { headers: { "Cache-Control": "no-store" } });
}
