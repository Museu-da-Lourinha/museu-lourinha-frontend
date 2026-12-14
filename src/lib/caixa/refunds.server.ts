import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  creditNotes,
  orderLines,
  orders,
  posSaleLines,
  posSales,
  shopProducts,
  shopStockMovements,
  shopVariants,
  tickets,
  tillMovements,
  tillSessions,
  type CreditNote,
} from "@/lib/db/schema";
import type { Staff } from "@/lib/auth/session";
import { invoiceLines, orderVendusItem } from "@/lib/bilheteira/invoice.server";
import { invoicedPosLines, posVendusItem } from "@/lib/caixa/sales.server";
import { returnToVendusStock } from "@/lib/shop/vendus-stock.server";
import { createDocument, findDocument, vendusConfig, type VendusDocument, type VendusItem } from "@/lib/vendus/client";

/**
 * Reembolsos e notas de crédito (só a administração).
 *
 * - Venda da receção: total ou por linhas. A loja repõe o stock; os bilhetes ficam anulados e
 *   os lugares libertados. Reembolso em numerário sai da caixa aberta.
 * - Encomenda online: anulação total (ver refundOrder); o dinheiro devolve-se na ifthenpay.
 *
 * A NC no Vendus refere a fatura original (n.º e linha). Se a fatura ainda não existe, a NC
 * fica pendente e a tarefa agendada emite-a depois da fatura. Uma venda anulada por inteiro
 * antes de ser faturada não leva documento nenhum (a fatura deixa de ser emitida).
 */

export class RefundRejected extends Error {}

export const REFUND_METHODS = [
  { value: "numerario", label: "Numerário (sai da caixa)" },
  { value: "cartao", label: "Cartão (devolução no TPA)" },
  { value: "mbway", label: "MB WAY" },
] as const;
export type RefundMethod = (typeof REFUND_METHODS)[number]["value"];

export type NoteLine = { lineId: string; qty: number; title: string; unitCents: number };

/* ---------------- Venda da receção ---------------- */

export async function refundPosSale(
  saleId: string,
  input: { lines: { lineId: string; qty: number }[]; method: RefundMethod; reason: string },
  staff: Staff,
): Promise<CreditNote> {
  const reason = input.reason.trim().slice(0, 300);
  if (!reason) throw new RefundRejected("Indique o motivo.");
  if (!REFUND_METHODS.some((m) => m.value === input.method)) throw new RefundRejected("Escolha como devolve o dinheiro.");
  const wanted = input.lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (!wanted.length) throw new RefundRejected("Escolha o que é devolvido.");
  const db = getDb();
  /** Artigos que voltam ao stock do Vendus (só se a venda já tinha saído na fatura do Vendus). */
  const restock: { productId: string; variantId: string | null; qty: number }[] = [];
  let saleNumber = 0;

  const note = await db.transaction(async (t) => {
    const [sale] = await t.select().from(posSales).where(eq(posSales.id, saleId)).for("update");
    if (!sale) throw new RefundRejected("Venda desconhecida.");
    if (sale.status === "anulada") throw new RefundRejected("Esta venda já está anulada.");
    const all = await t.select().from(posSaleLines).where(eq(posSaleLines.saleId, sale.id)).orderBy(asc(posSaleLines.sort));

    const noteLines: NoteLine[] = [];
    for (const w of wanted) {
      const l = all.find((x) => x.id === w.lineId);
      if (!l) throw new RefundRejected("Linha desconhecida.");
      const left = l.qty - l.refundedQty;
      if (w.qty > left) throw new RefundRejected(`${l.title}: só há ${left} por devolver.`);
      noteLines.push({ lineId: l.id, qty: w.qty, title: l.title, unitCents: l.unitCents });

      await t.update(posSaleLines).set({ refundedQty: l.refundedQty + w.qty }).where(eq(posSaleLines.id, l.id));
      l.refundedQty += w.qty;

      if (l.kind === "loja") {
        saleNumber = sale.number;
        if (sale.invoiceRef) restock.push({ productId: l.refId, variantId: l.variantId, qty: w.qty });
        // O artigo volta ao stock.
        const table = l.variantId ? shopVariants : shopProducts;
        const where = l.variantId ? eq(shopVariants.id, l.variantId) : eq(shopProducts.id, l.refId);
        const [after] = await t.update(table).set({ stock: sql`${table.stock} + ${w.qty}` }).where(where).returning({ stock: table.stock });
        if (after)
          await t.insert(shopStockMovements).values({
            productId: l.refId,
            variantId: l.variantId,
            delta: w.qty,
            after: after.stock,
            reason: "devolucao",
            note: `Caixa · devolução da venda n.º ${sale.number}`,
            userEmail: staff.email,
          });
      } else if (l.orderId) {
        // Bilhetes: anula w.qty bilhetes desta linha e liberta os lugares.
        const [ol] = await t
          .select()
          .from(orderLines)
          .where(and(eq(orderLines.orderId, l.orderId), eq(orderLines.ticketTypeId, l.refId), eq(orderLines.unitCents, l.unitCents)));
        if (ol) {
          const ids = await t
            .select({ id: tickets.id })
            .from(tickets)
            .where(and(eq(tickets.orderLineId, ol.id), inArray(tickets.status, ["valid", "used"])))
            .limit(w.qty);
          if (ids.length) await t.update(tickets).set({ status: "void" }).where(inArray(tickets.id, ids.map((x) => x.id)));
          const [o] = await t.select().from(orders).where(eq(orders.id, l.orderId)).for("update");
          if (o) {
            const seats = Math.max(0, o.seats - w.qty * ol.seatsPerUnit);
            await t
              .update(orders)
              .set(seats === 0 ? { seats: 0, status: "refunded" } : { seats, totalCents: Math.max(0, o.totalCents - w.qty * l.unitCents) })
              .where(eq(orders.id, o.id));
          }
        }
      }
    }

    const amount = noteLines.reduce((n, l) => n + l.qty * l.unitCents, 0);
    const fully = all.every((l) => l.refundedQty >= l.qty);
    if (fully) {
      await t.update(posSales).set({ status: "anulada" }).where(eq(posSales.id, sale.id));
      // Sem fatura, a venda anulada já não é faturada: as devoluções anteriores ficam sem NC.
      if (!sale.invoiceRef)
        await t
          .update(creditNotes)
          .set({ status: "sem-documento" })
          .where(and(eq(creditNotes.posSaleId, sale.id), eq(creditNotes.status, "pendente")));
    }

    // Numerário: sai da caixa aberta.
    let tillId: string | null = null;
    if (amount > 0) {
      const [till] = await t.select({ id: tillSessions.id }).from(tillSessions).where(eq(tillSessions.status, "aberta"));
      if (input.method === "numerario" && !till) throw new RefundRejected("Para devolver em numerário, a caixa tem de estar aberta.");
      tillId = till?.id ?? null;
    }

    // Sem fatura e anulada por inteiro: a fatura já não vai ser emitida, logo não há NC.
    const status = amount === 0 || (!sale.invoiceRef && fully) ? "sem-documento" : "pendente";
    const [n] = await t
      .insert(creditNotes)
      .values({ posSaleId: sale.id, status, amountCents: amount, reason, refundMethod: input.method, lines: noteLines, tillSessionId: tillId, staffEmail: staff.email })
      .returning();
    if (input.method === "numerario" && amount > 0 && tillId)
      await t.insert(tillMovements).values({
        sessionId: tillId,
        kind: "reembolso",
        amountCents: amount,
        reason: `Devolução da venda n.º ${sale.number}: ${reason}`.slice(0, 200),
        creditNoteId: n.id,
        staffEmail: staff.email,
      });
    return n;
  });

  await issueCreditNote(note.id);
  await returnToVendusStock(restock, `Devolução da venda n.º ${saleNumber} (caixa da receção)`);
  return note;
}

/* ---------------- Encomenda online (anulação total) ---------------- */

/** Nota de crédito de uma encomenda online já marcada como reembolsada. */
export async function creditOrder(orderId: string, reason: string, staff: Staff): Promise<CreditNote | null> {
  const db = getDb();
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o || o.posSaleId || o.totalCents <= 0) return null;
  const [exists] = await db.select({ id: creditNotes.id }).from(creditNotes).where(eq(creditNotes.orderId, o.id));
  if (exists) return null;
  const lines = await invoiceLines(o.id);
  const noteLines: NoteLine[] = lines.map((l) => ({ lineId: l.id, qty: l.qty, title: l.ticketName, unitCents: l.unitCents }));
  const [n] = await db
    .insert(creditNotes)
    .values({
      orderId: o.id,
      // Sem fatura, a encomenda reembolsada já não é faturada.
      status: o.invoiceRef ? "pendente" : "sem-documento",
      amountCents: o.totalCents,
      reason: reason.slice(0, 300),
      refundMethod: o.paymentMethod === "MB" ? "transferencia" : "ifthenpay",
      lines: noteLines,
      staffEmail: staff.email,
    })
    .returning();
  await issueCreditNote(n.id);
  return n;
}

/* ---------------- NC no Vendus ---------------- */

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

/** Emite a NC no Vendus (se a fatura original já existe). Nunca lança. */
export async function issueCreditNote(id: string): Promise<"issued" | "skipped" | "failed"> {
  const cfg = vendusConfig();
  if (!cfg) return "skipped";
  const db = getDb();
  const [n] = await db
    .update(creditNotes)
    .set({ lockedAt: new Date() })
    .where(
      and(
        eq(creditNotes.id, id),
        eq(creditNotes.status, "pendente"),
        or(isNull(creditNotes.lockedAt), lt(creditNotes.lockedAt, sql`now() - make_interval(mins => ${LOCK_MINUTES})`)),
      ),
    )
    .returning();
  if (!n) return "skipped";
  const unlock = () => db.update(creditNotes).set({ lockedAt: null }).where(eq(creditNotes.id, n.id));

  const ref = `NC${n.number}`;
  try {
    const noteLines = n.lines as NoteLine[];
    let original: string | null = null;
    let items: VendusItem[] = [];
    let registerId = cfg.registerId;

    if (n.posSaleId) {
      const [sale] = await db.select().from(posSales).where(eq(posSales.id, n.posSaleId));
      original = sale?.invoiceRef ?? null;
      if (original) {
        const lines = invoicedPosLines(await db.select().from(posSaleLines).where(eq(posSaleLines.saleId, n.posSaleId)));
        items = noteLines
          .filter((nl) => nl.unitCents > 0)
          .map((nl) => {
            const idx = lines.findIndex((l) => l.id === nl.lineId);
            if (idx < 0) throw new Error("linha da venda não encontrada");
            return { ...posVendusItem(cfg, lines[idx], nl.qty), reference_document: { document_number: original!, document_row: idx + 1 } };
          });
      }
      registerId = cfg.posRegisterId;
    } else if (n.orderId) {
      const [o] = await db.select().from(orders).where(eq(orders.id, n.orderId));
      original = o?.invoiceRef ?? null;
      if (o && original) {
        if (!cfg.tax) throw new Error("VENDUS_TICKET_TAX não está definido (obrigatório em modo normal)");
        const lines = await invoiceLines(o.id);
        items = noteLines.map((nl) => {
          const idx = lines.findIndex((l) => l.id === nl.lineId);
          if (idx < 0) throw new Error("linha da encomenda não encontrada");
          return { ...orderVendusItem(cfg.tax!, o, lines[idx], nl.qty), reference_document: { document_number: original!, document_row: idx + 1 } };
        });
      }
    }

    // A fatura original ainda não foi emitida: fica pendente, sem contar como tentativa.
    if (!original) {
      await unlock();
      return "skipped";
    }
    if (!items.length) {
      await db.update(creditNotes).set({ status: "sem-documento", lockedAt: null }).where(eq(creditNotes.id, n.id));
      return "skipped";
    }

    let doc: VendusDocument | null = n.attempts > 0 ? await findDocument(cfg, ref) : null;
    if (!doc)
      doc = await createDocument(
        cfg,
        { type: "NC", external_reference: ref, tx_id: `nc-${n.number}`, stock_operation: "none", notes: n.reason.slice(0, 200), items },
        { registerId },
      );
    await db
      .update(creditNotes)
      .set({ status: "emitida", documentRef: doc.number, vendusDocumentId: doc.id, error: null, attempts: n.attempts + 1, lockedAt: null })
      .where(eq(creditNotes.id, n.id));
    return "issued";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[caixa] nota de crédito no Vendus falhou", n.number, msg);
    await db.update(creditNotes).set({ error: msg.slice(0, 500), attempts: n.attempts + 1, lockedAt: null }).where(eq(creditNotes.id, n.id));
    return "failed";
  }
}

/** NC por emitir (falhas ou à espera da fatura), últimos 30 dias. */
export async function retryCreditNotes(): Promise<number> {
  if (!vendusConfig()) return 0;
  const due = await getDb()
    .select({ id: creditNotes.id })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.status, "pendente"),
        lt(creditNotes.attempts, MAX_ATTEMPTS),
        lt(creditNotes.createdAt, sql`now() - interval '2 minutes'`),
        gt(creditNotes.createdAt, sql`now() - interval '30 days'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const c of due) if ((await issueCreditNote(c.id)) === "issued") n++;
  return n;
}

export async function creditNotesFor(where: { posSaleId?: string; orderId?: string }) {
  const cond = where.posSaleId ? eq(creditNotes.posSaleId, where.posSaleId) : where.orderId ? eq(creditNotes.orderId, where.orderId) : undefined;
  if (!cond) return [];
  return getDb().select().from(creditNotes).where(cond).orderBy(desc(creditNotes.createdAt));
}
