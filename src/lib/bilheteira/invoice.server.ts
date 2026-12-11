import { and, asc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { orderLines, orders, type Order, type OrderLine } from "@/lib/db/schema";
import { createDocument, findDocument, vendusConfig, type VendusConfig, type VendusDocument, type VendusItem, type VendusTax } from "@/lib/vendus/client";

/**
 * Fatura-Recibo automática no Vendus para as encomendas pagas da bilheteira.
 *
 * - Só encomendas pagas, com valor > 0 e ainda sem fatura (nem automática nem registada à mão).
 * - Idempotente: um trinco na encomenda impede duas emissões em paralelo (callback e
 *   reconciliação ao mesmo tempo), o `tx_id` impede duplicados no Vendus e, antes de repetir
 *   uma tentativa falhada, procura-se o documento pela referência externa (n.º da encomenda).
 * - Nunca lança: em caso de falha guarda o erro e a tarefa agendada volta a tentar.
 */

const MAX_ATTEMPTS = 5;
/** Tempo máximo de uma emissão; depois disso o trinco é considerado abandonado. */
const LOCK_MINUTES = 5;

export function invoicingEnabled(): boolean {
  return vendusConfig() !== null;
}

/** Valor em euros com 2 casas, como o Vendus espera. */
const euros = (cents: number) => Math.round(cents) / 100;

/** NIF português válido (9 algarismos e dígito de controlo). */
export function validNif(nif: string | null | undefined): nif is string {
  if (!nif || !/^\d{9}$/.test(nif)) return false;
  const sum = [...nif.slice(0, 8)].reduce((s, d, i) => s + Number(d) * (9 - i), 0);
  const check = 11 - (sum % 11);
  return (check >= 10 ? 0 : check) === Number(nif[8]);
}

function paymentId(cfg: VendusConfig, method: string | null): number | undefined {
  return (method && cfg.paymentIds[method]) || cfg.paymentIds["*"];
}

/**
 * Linhas da encomenda pela ordem em que entram na fatura. A nota de crédito usa a mesma
 * ordem para indicar a linha da fatura que credita (document_row).
 */
export function invoiceLines(orderId: string) {
  return getDb().select().from(orderLines).where(eq(orderLines.orderId, orderId)).orderBy(asc(orderLines.ticketTypeId), asc(orderLines.id));
}

/** Linha da encomenda como artigo do Vendus (FR e NC). */
export function orderVendusItem(tax: VendusTax, o: Order, l: OrderLine, qty = l.qty): VendusItem {
  const [y, m, d] = o.visitDate.split("-");
  return {
    reference: `bilhete-${l.ticketTypeId}`.slice(0, 30),
    title: `${o.productName} · ${l.ticketName} · ${d}/${m}/${y} ${o.sessionStart}`.slice(0, 120),
    qty,
    gross_price: euros(l.unitCents),
    type_id: "S",
    tax_id: tax.id,
    ...(tax.exemption ? { tax_exemption: tax.exemption } : {}),
  };
}

export type InvoiceResult = "issued" | "skipped" | "failed";

export async function invoiceOrder(orderId: string): Promise<InvoiceResult> {
  const cfg = vendusConfig();
  if (!cfg) return "skipped";
  const db = getDb();

  // Trinco: só passa quem conseguir marcar a encomenda.
  const [o] = await db
    .update(orders)
    .set({ invoiceLockedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.status, "paid"),
        gt(orders.totalCents, 0),
        isNull(orders.invoiceRef),
        isNull(orders.posSaleId),
        or(isNull(orders.invoiceLockedAt), lt(orders.invoiceLockedAt, sql`now() - make_interval(mins => ${LOCK_MINUTES})`)),
      ),
    )
    .returning();
  if (!o) return "skipped";

  const ref = String(o.number);
  try {
    const tax = cfg.tax;
    if (!tax) throw new Error("VENDUS_TICKET_TAX não está definido (obrigatório em modo normal)");
    const lines = await invoiceLines(o.id);
    if (!lines.length) throw new Error("encomenda sem linhas");

    // Uma tentativa anterior pode ter criado o documento sem termos recebido a resposta.
    let doc: VendusDocument | null = o.invoiceAttempts > 0 ? await findDocument(cfg, ref) : null;
    if (!doc) {
      const pid = paymentId(cfg, o.paymentMethod);
      const nif = validNif(o.buyerNif) ? o.buyerNif : undefined;
      doc = await createDocument(cfg, {
        type: "FR",
        external_reference: ref,
        tx_id: `bilheteira-${ref}`,
        items: lines.map((l) => orderVendusItem(tax, o, l)),
        ...(pid ? { payments: [{ id: pid, amount: euros(o.totalCents) }] } : {}),
        // O Vendus envia a fatura por email ao comprador. Sem NIF válido: consumidor final
        // (nome e email; o Vendus recusa um cliente só com email).
        client: nif
          ? { name: o.buyerName, fiscal_id: nif, email: o.buyerEmail, send_email: "yes" }
          : { name: o.buyerName, email: o.buyerEmail, send_email: "yes" },
      });
    }

    await db
      .update(orders)
      .set({
        invoiceRef: doc.number,
        invoicedAt: new Date(),
        vendusDocumentId: doc.id,
        invoiceError: null,
        invoiceAttempts: o.invoiceAttempts + 1,
        invoiceLockedAt: null,
      })
      .where(eq(orders.id, o.id));
    return "issued";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[bilheteira] fatura no Vendus falhou", o.number, msg);
    await db
      .update(orders)
      .set({ invoiceError: msg.slice(0, 500), invoiceAttempts: o.invoiceAttempts + 1, invoiceLockedAt: null })
      .where(eq(orders.id, o.id));
    return "failed";
  }
}

/**
 * Faturas por emitir (falhas anteriores ou pagamentos que não passaram pelo callback).
 * Só os últimos 7 dias: ao ligar o Vendus, as encomendas antigas não são faturadas de repente.
 */
export async function retryInvoices(): Promise<number> {
  if (!invoicingEnabled()) return 0;
  const due = await getDb()
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "paid"),
        gt(orders.totalCents, 0),
        isNull(orders.invoiceRef),
        isNull(orders.posSaleId),
        lt(orders.invoiceAttempts, MAX_ATTEMPTS),
        lt(orders.paidAt, sql`now() - interval '2 minutes'`),
        gt(orders.paidAt, sql`now() - interval '7 days'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const o of due) if ((await invoiceOrder(o.id)) === "issued") n++;
  return n;
}
