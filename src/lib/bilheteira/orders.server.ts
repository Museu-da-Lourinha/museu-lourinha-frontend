import { randomBytes } from "node:crypto";
import { and, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { orderLines, orders, paymentEvents, tickets, type Order } from "@/lib/db/schema";
import { tx } from "./catalog";
import { getProduct } from "./catalog.server";
import { siteUrl } from "./site-url";
import { allocate, isSmart } from "./allocate";
import { quote, type OrderError } from "./order";
import { getPaymentProvider } from "./payments";
import type { ConfirmedPayment } from "./payments/types";
import { sendMail } from "./email/send";
import { ticketEmail } from "./email/ticket-email";
import { invoiceOrder } from "./invoice.server";

/**
 * Encomendas da bilheteira (só servidor).
 *
 * - Os lugares ficam reservados enquanto a encomenda está pendente e não expirou.
 * - A verificação de lotação corre dentro de uma transação com um advisory lock
 *   por sessão (produto + data + hora): dois pedidos ao mesmo tempo não vendem
 *   o mesmo lugar.
 * - Só o callback da ifthenpay (ou a reconciliação) marca a encomenda como paga.
 */

/** Minutos que os lugares ficam reservados à espera do pagamento. */
const HOLD_MINUTES = Number(process.env.BILHETEIRA_HOLD_MINUTES ?? 60);
/**
 * Encomendas por pagar (ainda a reservar lugares) permitidas ao mesmo tempo por email
 * e por IP: impede que alguém esgote sessões com encomendas que nunca paga.
 */
const MAX_PENDING_PER_EMAIL = 2;
const MAX_PENDING_PER_IP = 4;
/** Encomendas só gratuitas por dia (24 h): um jornalista não precisa de mais. */
const MAX_FREE_PER_EMAIL = 1;
const MAX_FREE_PER_IP = 3;

export type CreateOrderInput = {
  product: string;
  date: string;
  session: string;
  quantities: Record<string, number>;
  /** Escolha automática (visitas com pacotes/grupo): quem vem, por bilhete individual. */
  people?: Record<string, number>;
  buyer: { name: string; email: string; nif?: string };
  locale: string;
  clientIp?: string | null;
};

export class OrderRejected extends Error {
  constructor(
    public errors: (OrderError | { code: "sold-out"; left: number } | { code: "unknown-product" } | { code: "too-many-pending" } | { code: "too-many-free" })[],
  ) {
    super("order rejected");
  }
}

export type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const token = () => randomBytes(24).toString("base64url");

/** Código de bilhete: 10 caracteres sem ambíguos (0/O, 1/I/L). */
export function ticketCode(): string {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

function lisbonDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(d);
}

/** Lugares ocupados numa sessão (pagos + pendentes ainda válidos). Chamar dentro do lock. */
export async function seatsTaken(t: Tx | ReturnType<typeof getDb>, product: string, date: string, session: string, exceptId?: string) {
  const [row] = await t
    .select({ n: sql<number>`coalesce(sum(${orders.seats}), 0)::int` })
    .from(orders)
    .where(
      and(
        eq(orders.productSlug, product),
        eq(orders.visitDate, date),
        eq(orders.sessionStart, session),
        or(eq(orders.status, "paid"), and(eq(orders.status, "pending"), gt(orders.expiresAt, sql`now()`))),
        exceptId ? sql`${orders.id} <> ${exceptId}` : undefined,
      ),
    );
  return row?.n ?? 0;
}

export async function lockSession(t: Tx, product: string, date: string, session: string) {
  await t.execute(sql`select pg_advisory_xact_lock(hashtext(${`${product}|${date}|${session}`}))`);
}

export async function createOrder(input: CreateOrderInput, site: string): Promise<{ order: Order; redirectUrl: string }> {
  const product = await getProduct(input.product);
  if (!product || product.group !== "publico") throw new OrderRejected([{ code: "unknown-product" }]);

  // Visitas com pacotes ou grupo: o servidor escolhe os bilhetes a partir de quem vem.
  const quantities = input.people && isSmart(product) ? allocate(product, input.people).quantities : input.quantities;
  const q = quote(product, { date: input.date, session: input.session, quantities });
  if (q.errors.length) throw new OrderRejected(q.errors);

  const db = getDb();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000);

  const email = input.buyer.email.trim().toLowerCase();
  const ip = input.clientIp?.trim() || null;
  const holding = and(eq(orders.status, "pending"), gt(orders.expiresAt, sql`now()`));
  const [pend] = await db
    .select({
      byEmail: sql<number>`count(*) filter (where ${orders.buyerEmail} = ${email})::int`,
      byIp: ip ? sql<number>`count(*) filter (where ${orders.clientIp} = ${ip})::int` : sql<number>`0`,
    })
    .from(orders)
    .where(holding);
  if ((pend?.byEmail ?? 0) >= MAX_PENDING_PER_EMAIL || (pend?.byIp ?? 0) >= MAX_PENDING_PER_IP)
    throw new OrderRejected([{ code: "too-many-pending" }]);

  if (q.totalCents === 0) {
    const [free] = await db
      .select({
        byEmail: sql<number>`count(*) filter (where ${orders.buyerEmail} = ${email})::int`,
        byIp: ip ? sql<number>`count(*) filter (where ${orders.clientIp} = ${ip})::int` : sql<number>`0`,
      })
      .from(orders)
      .where(and(eq(orders.totalCents, 0), ne(orders.status, "cancelled"), gt(orders.createdAt, sql`now() - interval '24 hours'`)));
    if ((free?.byEmail ?? 0) >= MAX_FREE_PER_EMAIL || (free?.byIp ?? 0) >= MAX_FREE_PER_IP) throw new OrderRejected([{ code: "too-many-free" }]);
  }

  const order = await db.transaction(async (t) => {
    await lockSession(t, product.slug, input.date, input.session);
    if (product.capacity !== null) {
      const taken = await seatsTaken(t, product.slug, input.date, input.session);
      if (taken + q.seats > product.capacity)
        throw new OrderRejected([{ code: "sold-out", left: Math.max(0, product.capacity - taken) }]);
    }
    const [o] = await t
      .insert(orders)
      .values({
        accessToken: token(),
        productSlug: product.slug,
        productName: tx(product.name, input.locale),
        visitDate: input.date,
        sessionStart: input.session,
        seats: q.seats,
        totalCents: q.totalCents,
        buyerName: input.buyer.name.trim(),
        buyerEmail: email,
        buyerNif: input.buyer.nif?.replace(/\s/g, "") || null,
        locale: input.locale,
        clientIp: ip,
        expiresAt,
      })
      .returning();
    await t.insert(orderLines).values(
      q.lines.map((l) => {
        const tk = product.tickets.find((x) => x.id === l.ticketId)!;
        return {
          orderId: o.id,
          ticketTypeId: l.ticketId,
          ticketName: tx(tk.name, input.locale),
          qty: l.qty,
          unitCents: l.unitCents,
          totalCents: l.totalCents,
          seatsPerUnit: tk.seats,
        };
      }),
    );
    return o;
  });

  const orderPage = `${site}/${input.locale}/bilheteira/encomenda/${order.id}?t=${order.accessToken}`;

  // Bilhetes gratuitos (ex.: Jornalistas): sem pagamento.
  if (order.totalCents === 0) {
    await markPaid({ orderNumber: order.number, amountCents: 0, method: "FREE", paidAtRaw: null }, "free");
    await afterOrderPaid(order.id);
    return { order, redirectUrl: orderPage };
  }

  try {
    const provider = getPaymentProvider();
    const link = await provider.createLink({
      orderNumber: order.number,
      amountCents: order.totalCents,
      description: `Museu da Lourinhã · ${order.productName} · ${input.date} ${input.session} · #${order.number}`,
      locale: input.locale,
      expiresOn: lisbonDate(expiresAt),
      successUrl: `${orderPage}&r=ok`,
      errorUrl: `${orderPage}&r=erro`,
      cancelUrl: `${orderPage}&r=cancelado`,
      closeUrl: `${site}/${input.locale}/bilheteira`,
    });
    await db.update(orders).set({ paymentUrl: link.url, paymentPin: link.pin ?? null }).where(eq(orders.id, order.id));
    return { order, redirectUrl: link.url };
  } catch (e) {
    // Sem link de pagamento: liberta os lugares.
    await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
    throw e;
  }
}

export type MarkPaidOutcome = "paid" | "already-paid" | "unknown-order" | "amount-mismatch" | "not-payable";
export type MarkPaidResult = { outcome: MarkPaidOutcome; orderId?: string };

/**
 * Confirma um pagamento: marca a encomenda como paga e emite os bilhetes.
 * Idempotente (callbacks repetidos não duplicam nada). Se a encomenda já tinha
 * expirado e entretanto a sessão esgotou, fica paga mas marcada para o
 * backoffice resolver (o dinheiro já foi recebido).
 */
export async function markPaid(p: ConfirmedPayment, source: string): Promise<MarkPaidResult> {
  const db = getDb();
  return db.transaction(async (t) => {
    const [o] = await t.select().from(orders).where(eq(orders.number, p.orderNumber)).for("update");
    const log = (outcome: string) =>
      t.insert(paymentEvents).values({ orderId: o?.id ?? null, source, outcome, payload: p });

    if (!o) {
      await log("unknown-order");
      return { outcome: "unknown-order" };
    }
    if (o.status === "paid") {
      await log("already-paid");
      return { outcome: "already-paid", orderId: o.id };
    }
    if (o.status === "refunded") {
      await log("not-payable");
      return { outcome: "not-payable", orderId: o.id };
    }
    if (p.amountCents !== o.totalCents) {
      await log("amount-mismatch");
      return { outcome: "amount-mismatch", orderId: o.id };
    }

    let needsAttention = false;
    if (o.status !== "pending" || o.expiresAt <= new Date()) {
      const product = await getProduct(o.productSlug, { includeInactive: true });
      await lockSession(t, o.productSlug, o.visitDate, o.sessionStart);
      if (product?.capacity != null) {
        const taken = await seatsTaken(t, o.productSlug, o.visitDate, o.sessionStart, o.id);
        needsAttention = taken + o.seats > product.capacity;
      }
    }

    await t
      .update(orders)
      .set({ status: "paid", paidAt: new Date(), paymentMethod: p.method, needsAttention })
      .where(eq(orders.id, o.id));

    const lines = await t.select().from(orderLines).where(eq(orderLines.orderId, o.id));
    const rows = lines.flatMap((l) => Array.from({ length: l.qty }, () => ({ orderId: o.id, orderLineId: l.id, code: ticketCode() })));
    if (rows.length) await t.insert(tickets).values(rows);

    await log(needsAttention ? "paid-over-capacity" : "paid");
    return { outcome: "paid", orderId: o.id };
  });
}

/** Encomenda para a página pública (só com o token certo). */
export async function getOrderForPage(id: string, accessToken: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o || o.accessToken !== accessToken) return null;
  const lines = await db.select().from(orderLines).where(eq(orderLines.orderId, o.id));
  const tks = o.status === "paid" ? await db.select().from(tickets).where(eq(tickets.orderId, o.id)) : [];
  return { order: o, lines, tickets: tks };
}

/** Pendentes que passaram do prazo → expiradas; desativa os links de pagamento. */
export async function expireOrders(): Promise<number> {
  const db = getDb();
  const expired = await db
    .update(orders)
    .set({ status: "expired" })
    .where(and(eq(orders.status, "pending"), lt(orders.expiresAt, sql`now()`)))
    .returning({ url: orders.paymentUrl });
  const provider = getPaymentProvider();
  await Promise.all(expired.filter((e) => e.url).map((e) => provider.disableLink(e.url!)));
  return expired.length;
}

/** Aplica pagamentos vindos da reconciliação a encomendas ainda não pagas. */
export async function applyReconciliation(payments: ConfirmedPayment[]): Promise<number> {
  if (!payments.length) return 0;
  const db = getDb();
  const open = await db
    .select({ number: orders.number })
    .from(orders)
    .where(and(inArray(orders.number, payments.map((p) => p.orderNumber)), inArray(orders.status, ["pending", "expired", "cancelled"])));
  let n = 0;
  for (const o of open) {
    const p = payments.find((x) => x.orderNumber === o.number)!;
    const r = await markPaid(p, "reconciliation");
    if (r.outcome === "paid" && r.orderId) {
      n++;
      await afterOrderPaid(r.orderId);
    }
  }
  return n;
}

/**
 * Depois de uma encomenda ficar paga: fatura no Vendus (se estiver ligado) e email com os
 * bilhetes. A fatura vem primeiro para o n.º já existir quando o email sai. Nunca lança.
 */
export async function afterOrderPaid(orderId: string): Promise<void> {
  await invoiceOrder(orderId);
  await sendTicketsEmail(orderId);
}

/**
 * Envia (ou reenvia) o email com os bilhetes. Nunca lança: em caso de falha
 * conta a tentativa, e a tarefa agendada volta a tentar.
 */
export async function sendTicketsEmail(orderId: string, opts: { force?: boolean } = {}): Promise<boolean> {
  const db = getDb();
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o || o.status !== "paid" || (o.emailSentAt && !opts.force)) return false;
  // Venda na receção sem email do cliente: nada a enviar.
  if (o.posSaleId && !o.buyerEmail) return false;
  try {
    const lines = await db.select().from(orderLines).where(eq(orderLines.orderId, o.id));
    const tks = await db.select().from(tickets).where(eq(tickets.orderId, o.id));
    await sendMail(await ticketEmail(o, lines, tks, siteUrl()));
    await db.update(orders).set({ emailSentAt: new Date(), emailAttempts: o.emailAttempts + 1 }).where(eq(orders.id, o.id));
    return true;
  } catch (e) {
    console.error("[bilheteira] email dos bilhetes falhou", o.number, e);
    await db.update(orders).set({ emailAttempts: o.emailAttempts + 1 }).where(eq(orders.id, o.id));
    return false;
  }
}

/** Emails por enviar (falhas anteriores), até 5 tentativas. */
export async function retryTicketEmails(): Promise<number> {
  const db = getDb();
  const due = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "paid"),
        isNull(orders.emailSentAt),
        isNull(orders.posSaleId),
        lt(orders.emailAttempts, 5),
        lt(orders.paidAt, sql`now() - interval '2 minutes'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const o of due) if (await sendTicketsEmail(o.id)) n++;
  return n;
}
