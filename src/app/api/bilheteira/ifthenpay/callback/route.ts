import { NextResponse } from "next/server";
import { markPaid } from "@/lib/bilheteira/orders.server";
import { parseCallback, validAntiPhishingKey } from "@/lib/bilheteira/payments/ifthenpay";

/**
 * GET /api/bilheteira/ifthenpay/callback — confirmação de pagamento da ifthenpay.
 *
 * URL a ativar na ifthenpay (Gateway Key de Pay by Link):
 *   {SITE}/api/bilheteira/ifthenpay/callback?key=[ANTI_PHISHING_KEY]&id=[ID]&amount=[AMOUNT]&payment_datetime=[PAYMENT_DATETIME]&payment_method=[PAYMENT_METHOD]
 *
 * A ifthenpay só considera entregue com HTTP 200 e repete até 13 vezes. Por isso:
 * 200 quando fica pago (ou já estava); 4xx quando o pedido não é válido.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (!validAntiPhishingKey(params.get("key"))) return new NextResponse("forbidden", { status: 403 });

  const payment = parseCallback(params);
  if (!payment) return new NextResponse("bad request", { status: 400 });

  const result = await markPaid(payment, "ifthenpay-callback");
  switch (result) {
    case "paid":
    case "already-paid":
      return new NextResponse("ok", { status: 200 });
    case "unknown-order":
      return new NextResponse("unknown order", { status: 404 });
    case "amount-mismatch":
      console.error("[bilheteira] valor do callback não bate certo", payment);
      return new NextResponse("amount mismatch", { status: 409 });
    default:
      return new NextResponse("not payable", { status: 409 });
  }
}
