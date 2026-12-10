import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { memberPayments, memberQuotas, members, paymentEvents, type Member } from "@/lib/db/schema";
import { getPaymentProvider } from "@/lib/bilheteira/payments";
import type { ConfirmedPayment } from "@/lib/bilheteira/payments/types";
import { siteUrl } from "@/lib/bilheteira/site-url";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { TIER_LABEL, TIER_PRICE } from "./tiers";
import { sendQuotaPaidEmail } from "./emails";
import { invoiceQuotaPayment } from "./invoice.server";

/**
 * Pagamento online das quotas (ifthenpay Pay by Link, a mesma conta da bilheteira).
 * Os números dos pagamentos de quotas começam em 900000001; o callback da ifthenpay
 * usa isso para distinguir quotas de encomendas de bilhetes.
 */
export const QUOTA_NUMBER_START = 900_000_001;
export const isQuotaPayment = (n: number) => n >= QUOTA_NUMBER_START;

/** Link de pagamento da quota de `year`. Lança erro se não houver valor fixo ou já estiver paga. */
export async function startQuotaPayment(m: Member, year: number): Promise<string> {
  const amountCents = TIER_PRICE[m.tier];
  if (!amountCents) throw new Error("Modalidade sem valor fixo");
  const db = getDb();
  const [paid] = await db
    .select({ id: memberQuotas.id })
    .from(memberQuotas)
    .where(and(eq(memberQuotas.memberId, m.id), eq(memberQuotas.year, year), eq(memberQuotas.status, "paga")));
  if (paid) throw new Error("Quota já paga");

  const expiresAt = new Date(Date.now() + 3 * 86400_000);
  const [p] = await db.insert(memberPayments).values({ memberId: m.id, year, amountCents, expiresAt }).returning();
  const locale = m.locale === "en" ? "en" : "pt";
  const area = `${siteUrl()}/${locale}/socios`;
  const link = await getPaymentProvider().createLink({
    orderNumber: p.number,
    amountCents,
    description: `Museu da Lourinhã · Quota ${year} · ${TIER_LABEL[m.tier]} · Sócio ${m.number ?? "novo"}`,
    locale,
    expiresOn: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(expiresAt),
    successUrl: `${area}?pagamento=ok`,
    errorUrl: `${area}?pagamento=erro`,
    cancelUrl: `${area}?pagamento=cancelado`,
    closeUrl: area,
  });
  await db.update(memberPayments).set({ paymentUrl: link.url }).where(eq(memberPayments.id, p.id));
  return link.url;
}

export type QuotaPaidOutcome = "paid" | "already-paid" | "unknown-order" | "amount-mismatch";

/** Marca um pagamento de quota como pago (callback, reconciliação ou teste). */
export async function markQuotaPaid(p: ConfirmedPayment, source: string): Promise<{ outcome: QuotaPaidOutcome; memberId?: string; paymentId?: string; welcome?: boolean; year?: number; amountCents?: number }> {
  const db = getDb();
  return db.transaction(async (t) => {
    const log = (outcome: string) => t.insert(paymentEvents).values({ orderId: null, source: `quota:${source}`, outcome, payload: p });
    const [pay] = await t.select().from(memberPayments).where(eq(memberPayments.number, p.orderNumber)).for("update");
    if (!pay) {
      await log("unknown-order");
      return { outcome: "unknown-order" };
    }
    if (pay.status === "paid") {
      await log("already-paid");
      return { outcome: "already-paid", memberId: pay.memberId };
    }
    if (p.amountCents !== pay.amountCents) {
      await log("amount-mismatch");
      return { outcome: "amount-mismatch", memberId: pay.memberId };
    }
    const today = lisbonToday().date;
    await t.update(memberPayments).set({ status: "paid", paidAt: new Date(), paymentMethod: p.method }).where(eq(memberPayments.id, pay.id));
    // Se a quota desse ano já estava registada (ex.: paga na receção entretanto), fica a primeira; o pagamento fica no histórico.
    await t
      .insert(memberQuotas)
      .values({ memberId: pay.memberId, year: pay.year, amountCents: pay.amountCents, method: "online", paidOn: today, paymentId: pay.id, recordedBy: "online" })
      .onConflictDoNothing();

    // Inscrição online: com o 1.º pagamento passa a sócio ativo e recebe número.
    const [m] = await t.select().from(members).where(eq(members.id, pay.memberId)).for("update");
    let welcome = false;
    if (m && m.status === "pendente") {
      await t.execute(sql`lock table ${members} in share row exclusive mode`);
      const [{ next }] = await t.select({ next: sql<number>`coalesce(max(${members.number}), 0) + 1` }).from(members);
      await t.update(members).set({ status: "ativo", number: m.number ?? next, joinedOn: m.joinedOn ?? today }).where(eq(members.id, m.id));
      welcome = true;
    }
    await log("paid");
    return { outcome: "paid", memberId: pay.memberId, paymentId: pay.id, welcome, year: pay.year, amountCents: pay.amountCents };
  });
}

/** Depois de pago: fatura no Vendus (se estiver ligado) e email ao sócio. Nunca lança. */
export async function afterQuotaPaid(r: Awaited<ReturnType<typeof markQuotaPaid>>) {
  if (r.outcome !== "paid" || !r.memberId) return;
  if (r.paymentId) await invoiceQuotaPayment(r.paymentId);
  try {
    const [m] = await getDb().select().from(members).where(eq(members.id, r.memberId));
    if (m) await sendQuotaPaidEmail(m, r.year!, r.amountCents!, Boolean(r.welcome));
  } catch (e) {
    console.error("[socios] email de quota paga falhou", e);
  }
}

/** Reconciliação: pagamentos de quotas recebidos na ifthenpay que não chegaram por callback. */
export async function reconcileQuotaPayments(payments: ConfirmedPayment[]): Promise<number> {
  const mine = payments.filter((p) => isQuotaPayment(p.orderNumber));
  if (!mine.length) return 0;
  const open = await getDb()
    .select({ number: memberPayments.number })
    .from(memberPayments)
    .where(and(inArray(memberPayments.number, mine.map((p) => p.orderNumber)), inArray(memberPayments.status, ["pending", "expired"])));
  let n = 0;
  for (const o of open) {
    const r = await markQuotaPaid(mine.find((p) => p.orderNumber === o.number)!, "reconciliation");
    if (r.outcome === "paid") {
      n++;
      await afterQuotaPaid(r);
    }
  }
  return n;
}

/** Pagamentos de quotas por pagar e fora de prazo passam a expirados. */
export async function expireQuotaPayments() {
  const r = await getDb()
    .update(memberPayments)
    .set({ status: "expired" })
    .where(and(eq(memberPayments.status, "pending"), lt(memberPayments.expiresAt, new Date())))
    .returning({ id: memberPayments.id });
  return r.length;
}
