import { and, asc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { shopOrderLines, shopOrders } from "@/lib/db/schema";
import { validNif } from "@/lib/bilheteira/invoice.server";
import { vendusRef } from "./catalog";
import { vendusStockEnabled } from "./vendus-stock.server";
import { createDocument, findDocument, taxForRate, vendusConfig, type VendusDocument, type VendusItem } from "@/lib/vendus/client";

/**
 * Fatura-Recibo automática no Vendus para as encomendas pagas da loja online (caixa "Loja Online").
 * Mesmas garantias da bilheteira: trinco, tx_id e procura pela referência antes de repetir.
 * IVA por linha (taxa do produto); os portes levam IVA normal. Com o stock no Vendus
 * (vendus-stock.server.ts), a fatura tira os artigos do stock de lá. Nunca lança.
 */

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;
const euros = (cents: number) => Math.round(cents) / 100;

export async function invoiceShopOrder(orderId: string): Promise<"issued" | "skipped" | "failed"> {
  const cfg = vendusConfig();
  if (!cfg) return "skipped";
  const db = getDb();
  const [o] = await db
    .update(shopOrders)
    .set({ invoiceLockedAt: new Date() })
    .where(
      and(
        eq(shopOrders.id, orderId),
        eq(shopOrders.status, "paid"),
        gt(shopOrders.totalCents, 0),
        isNull(shopOrders.invoiceRef),
        or(isNull(shopOrders.invoiceLockedAt), lt(shopOrders.invoiceLockedAt, sql`now() - make_interval(mins => ${LOCK_MINUTES})`)),
      ),
    )
    .returning();
  if (!o) return "skipped";

  const ref = String(o.number);
  try {
    const lines = await db.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id)).orderBy(asc(shopOrderLines.sort));
    if (!lines.length) throw new Error("encomenda sem linhas");
    const items: VendusItem[] = lines.map((l) => {
      const tax = taxForRate(l.vatRate);
      return {
        reference: vendusRef(l.sku, l.variantId ?? l.productId ?? l.id),
        title: l.title.slice(0, 120),
        qty: l.qty,
        gross_price: euros(l.unitCents),
        type_id: "P",
        tax_id: tax.id,
        ...(tax.exemption ? { tax_exemption: tax.exemption } : {}),
      };
    });
    if (o.shippingCents > 0)
      items.push({ reference: "portes", title: "Portes de envio (CTT)", qty: 1, gross_price: euros(o.shippingCents), type_id: "S", tax_id: "NOR" });

    let doc: VendusDocument | null = o.invoiceAttempts > 0 ? await findDocument(cfg, ref) : null;
    if (!doc) {
      const pid = (o.paymentMethod && cfg.paymentIds[o.paymentMethod]) || cfg.paymentIds["*"];
      const nif = validNif(o.buyerNif) ? o.buyerNif : undefined;
      doc = await createDocument(cfg, {
        type: "FR",
        external_reference: ref,
        tx_id: `loja-${ref}`,
        // Com o stock no Vendus, a venda tira-o de lá (só nos artigos com controlo de stock).
        stock_operation: vendusStockEnabled() ? "out" : "none",
        items,
        ...(pid ? { payments: [{ id: pid, amount: euros(o.totalCents) }] } : {}),
        client: nif
          ? { name: o.buyerName, fiscal_id: nif, email: o.buyerEmail, send_email: "yes" }
          : { name: o.buyerName, email: o.buyerEmail, send_email: "yes" },
      });
    }
    await db
      .update(shopOrders)
      .set({
        invoiceRef: doc.number,
        invoicedAt: new Date(),
        vendusDocumentId: doc.id,
        invoiceError: null,
        invoiceAttempts: o.invoiceAttempts + 1,
        invoiceLockedAt: null,
      })
      .where(eq(shopOrders.id, o.id));
    return "issued";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[loja] fatura no Vendus falhou", o.number, msg);
    await db
      .update(shopOrders)
      .set({ invoiceError: msg.slice(0, 500), invoiceAttempts: o.invoiceAttempts + 1, invoiceLockedAt: null })
      .where(eq(shopOrders.id, o.id));
    return "failed";
  }
}

export async function retryShopInvoices(): Promise<number> {
  if (!vendusConfig()) return 0;
  const due = await getDb()
    .select({ id: shopOrders.id })
    .from(shopOrders)
    .where(
      and(
        eq(shopOrders.status, "paid"),
        gt(shopOrders.totalCents, 0),
        isNull(shopOrders.invoiceRef),
        lt(shopOrders.invoiceAttempts, MAX_ATTEMPTS),
        lt(shopOrders.paidAt, sql`now() - interval '2 minutes'`),
        gt(shopOrders.paidAt, sql`now() - interval '7 days'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const o of due) if ((await invoiceShopOrder(o.id)) === "issued") n++;
  return n;
}
