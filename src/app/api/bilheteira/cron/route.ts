import { NextResponse } from "next/server";
import { applyReconciliation, expireOrders, retryTicketEmails } from "@/lib/bilheteira/orders.server";
import { retryInvoices } from "@/lib/bilheteira/invoice.server";
import { listPayments } from "@/lib/bilheteira/payments/ifthenpay";
import { mockPaymentsEnabled } from "@/lib/bilheteira/payments";
import { expireQuotaPayments, reconcileQuotaPayments } from "@/lib/socios/payments.server";
import { retryQuotaInvoices } from "@/lib/socios/invoice.server";
import { retryPosInvoices } from "@/lib/caixa/sales.server";
import { retryCreditNotes } from "@/lib/caixa/refunds.server";
import { applyShopReconciliation, expireShopOrders, retryShopFollowUps } from "@/lib/shop/orders.server";
import { syncStockFromVendus } from "@/lib/shop/vendus-stock.server";

/**
 * GET /api/bilheteira/cron — tarefa agendada (Vercel Cron, ver vercel.json):
 * 1. reconciliação: pagamentos das últimas 48 h na ifthenpay que não chegaram por callback;
 * 2. expira encomendas pendentes fora de prazo e desativa os links;
 * (2b. o mesmo para as encomendas da loja online, com o stock de volta;)
 * 3. volta a tentar as faturas e notas de crédito no Vendus e os emails de bilhetes que falharam;
 * 4. lê o stock da loja do Vendus.
 * Protegida com CRON_SECRET (o Vercel envia "Authorization: Bearer <CRON_SECRET>").
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return new NextResponse("unauthorized", { status: 401 });

  let reconciled = 0;
  let reconcileError: string | undefined;
  if (process.env.IFTHENPAY_BACKOFFICE_KEY && !mockPaymentsEnabled()) {
    try {
      const to = new Date();
      const list = await listPayments(new Date(to.getTime() - 48 * 3600_000), to);
      reconciled = (await applyReconciliation(list)) + (await reconcileQuotaPayments(list)) + (await applyShopReconciliation(list));
    } catch (e) {
      reconcileError = String(e);
      console.error("[bilheteira] reconciliação falhou", e);
    }
  }
  const expired = await expireOrders();
  const shopExpired = await expireShopOrders();
  await expireQuotaPayments();
  const invoices = (await retryInvoices()) + (await retryQuotaInvoices()) + (await retryPosInvoices());
  // Depois das faturas: as NC pendentes à espera da fatura original saem na mesma passagem.
  const creditNotes = await retryCreditNotes();
  const emails = await retryTicketEmails();
  const shop = await retryShopFollowUps();
  // Stock da loja vindo do Vendus (depois das faturas, que o tiram de lá).
  const stock = await syncStockFromVendus().then(
    (r) => ({ updated: r.updated, changed: r.changed.length, unmatched: r.unmatched }),
    (e) => ({ error: String(e) }),
  );
  return NextResponse.json({ reconciled, expired, shopExpired, invoices, creditNotes, emails, shop, stock, reconcileError });
}
