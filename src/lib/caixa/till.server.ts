import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { creditNotes, posSales, tillMovements, tillSessions, type TillSession } from "@/lib/db/schema";
import type { Staff } from "@/lib/auth/session";
import { registerMovement, vendusConfig, type TillOperation } from "@/lib/vendus/client";

/**
 * Abertura e fecho da caixa da receção.
 *
 * Só há uma caixa aberta de cada vez (índice único). Não se vende com a caixa fechada.
 * Numerário esperado no fecho = fundo + vendas em numerário + entradas − saídas − reembolsos
 * em numerário. Cartão e MB WAY não passam pela gaveta: aparecem só nos totais.
 * Os movimentos vão também para o Vendus, sem bloquear nada se falharem.
 */

export class TillRejected extends Error {}

export async function openTill(): Promise<TillSession | null> {
  const [s] = await getDb().select().from(tillSessions).where(eq(tillSessions.status, "aberta"));
  return s ?? null;
}

export async function tillById(id: string): Promise<TillSession | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [s] = await getDb().select().from(tillSessions).where(eq(tillSessions.id, id));
  return s ?? null;
}

export async function recentTills(limit = 60) {
  return getDb().select().from(tillSessions).orderBy(desc(tillSessions.openedAt)).limit(limit);
}

/** Regista no Vendus; guarda o erro na sessão, nunca lança. */
async function toVendus(sessionId: string, op: TillOperation, cents: number, description?: string) {
  const cfg = vendusConfig();
  if (!cfg) return;
  try {
    await registerMovement(cfg, op, cents, description);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[caixa] movimento no Vendus falhou", op, msg);
    await getDb()
      .update(tillSessions)
      .set({ vendusError: `${op}: ${msg}`.slice(0, 500) })
      .where(eq(tillSessions.id, sessionId));
  }
}

export async function startTill(floatCents: number, staff: Staff): Promise<TillSession> {
  if (!Number.isInteger(floatCents) || floatCents < 0 || floatCents > 1_000_000) throw new TillRejected("Indique o fundo de caixa.");
  if (await openTill()) throw new TillRejected("A caixa já está aberta.");
  let s: TillSession;
  try {
    [s] = await getDb().insert(tillSessions).values({ openingFloatCents: floatCents, openedBy: staff.email }).returning();
  } catch {
    // Duas aberturas ao mesmo tempo: o índice único deixa passar só uma.
    throw new TillRejected("A caixa já está aberta.");
  }
  await toVendus(s.id, "open", floatCents);
  return s;
}

export async function addTillMovement(kind: "entrada" | "saida", amountCents: number, reason: string, staff: Staff) {
  const s = await openTill();
  if (!s) throw new TillRejected("A caixa está fechada.");
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 1_000_000) throw new TillRejected("Indique o valor.");
  const why = reason.trim().slice(0, 200);
  if (!why) throw new TillRejected("Indique o motivo.");
  if (kind === "saida") {
    const sum = await tillSummary(s);
    if (amountCents > sum.expectedCash) throw new TillRejected(`Só há ${(sum.expectedCash / 100).toFixed(2).replace(".", ",")} € em numerário na caixa.`);
  }
  await getDb().insert(tillMovements).values({ sessionId: s.id, kind, amountCents, reason: why, staffEmail: staff.email });
  await toVendus(s.id, kind === "entrada" ? "in" : "out", amountCents, why);
}

export type TillTotals = {
  sales: number;
  salesCount: number;
  byMethod: { numerario: number; cartao: number; mbway: number };
  refunds: { numerario: number; cartao: number; mbway: number };
  entradas: number;
  saidas: number;
  expectedCash: number;
};

/** Totais da sessão e numerário esperado na gaveta. */
export async function tillSummary(s: TillSession): Promise<TillTotals> {
  const db = getDb();
  const sales = await db
    .select({ method: posSales.method, total: sql<number>`sum(${posSales.totalCents})::int`, n: sql<number>`count(*)::int` })
    .from(posSales)
    .where(eq(posSales.tillSessionId, s.id))
    .groupBy(posSales.method);
  const notes = await db
    .select({ method: creditNotes.refundMethod, total: sql<number>`sum(${creditNotes.amountCents})::int` })
    .from(creditNotes)
    .where(eq(creditNotes.tillSessionId, s.id))
    .groupBy(creditNotes.refundMethod);
  const moves = await db
    .select({ kind: tillMovements.kind, total: sql<number>`sum(${tillMovements.amountCents})::int` })
    .from(tillMovements)
    .where(eq(tillMovements.sessionId, s.id))
    .groupBy(tillMovements.kind);
  const m = (k: string) => sales.find((x) => x.method === k)?.total ?? 0;
  const r = (k: string) => notes.find((x) => x.method === k)?.total ?? 0;
  const mv = (k: string) => moves.find((x) => x.kind === k)?.total ?? 0;
  const byMethod = { numerario: m("numerario"), cartao: m("cartao"), mbway: m("mbway") };
  return {
    sales: byMethod.numerario + byMethod.cartao + byMethod.mbway,
    salesCount: sales.reduce((n, x) => n + x.n, 0),
    byMethod,
    refunds: { numerario: r("numerario"), cartao: r("cartao"), mbway: r("mbway") },
    entradas: mv("entrada"),
    saidas: mv("saida"),
    expectedCash: s.openingFloatCents + byMethod.numerario + mv("entrada") - mv("saida") - mv("reembolso"),
  };
}

export async function tillMovementsOf(sessionId: string) {
  return getDb().select().from(tillMovements).where(eq(tillMovements.sessionId, sessionId)).orderBy(asc(tillMovements.createdAt));
}

export async function tillSalesOf(sessionId: string) {
  return getDb().select().from(posSales).where(eq(posSales.tillSessionId, sessionId)).orderBy(asc(posSales.createdAt));
}

export async function closeTill(countedCents: number, note: string, staff: Staff): Promise<TillSession> {
  const s = await openTill();
  if (!s) throw new TillRejected("A caixa já está fechada.");
  if (!Number.isInteger(countedCents) || countedCents < 0 || countedCents > 10_000_000) throw new TillRejected("Indique o numerário contado.");
  const totals = await tillSummary(s);
  const [closed] = await getDb()
    .update(tillSessions)
    .set({
      status: "fechada",
      closedAt: new Date(),
      closedBy: staff.email,
      countedCents,
      expectedCents: totals.expectedCash,
      differenceCents: countedCents - totals.expectedCash,
      totals,
      note: note.trim().slice(0, 500) || null,
    })
    .where(and(eq(tillSessions.id, s.id), eq(tillSessions.status, "aberta")))
    .returning();
  if (!closed) throw new TillRejected("A caixa já está fechada.");
  await toVendus(s.id, "close", countedCents);
  return closed;
}
