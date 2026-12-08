import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import {
  auditLog,
  orderLines,
  orders,
  paymentEvents,
  schoolVisits,
  tickets,
} from "@/lib/db/schema";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";

/**
 * Consultas do backoffice (só servidor). Cada uma exige sessão: não basta o layout,
 * porque o Next pode renderizar só a página (pedidos RSC) sem passar pelo layout.
 */

export type Period = { from: string; to: string };

export function defaultPeriod(days = 30): Period {
  const today = lisbonToday().date;
  return { from: addDays(today, -(days - 1)), to: today };
}

/** Vendas pagas (por data de pagamento, hora de Lisboa) num período. */
export async function salesStats(p: Period) {
  await requireStaff();
  const db = getDb();
  const paidDay = sql`(${orders.paidAt} at time zone 'Europe/Lisbon')::date`;
  const where = and(
    eq(orders.status, "paid"),
    gte(paidDay, p.from),
    lte(paidDay, p.to),
  );

  const [totals] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${orders.totalCents}),0)::int`,
      seats: sql<number>`coalesce(sum(${orders.seats}),0)::int`,
    })
    .from(orders)
    .where(where);

  const byProduct = await db
    .select({
      product: orders.productSlug,
      name: sql<string>`max(${orders.productName})`,
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`sum(${orders.totalCents})::int`,
      seats: sql<number>`sum(${orders.seats})::int`,
    })
    .from(orders)
    .where(where)
    .groupBy(orders.productSlug)
    .orderBy(desc(sql`sum(${orders.totalCents})`));

  const byMethod = await db
    .select({
      method: sql<string>`coalesce(${orders.paymentMethod}, '—')`,
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`sum(${orders.totalCents})::int`,
    })
    .from(orders)
    .where(where)
    .groupBy(sql`coalesce(${orders.paymentMethod}, '—')`)
    .orderBy(desc(sql`sum(${orders.totalCents})`));

  const byDayRows = await db
    .select({
      day: sql<string>`${paidDay}::text`,
      revenue: sql<number>`sum(${orders.totalCents})::int`,
      orders: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(where)
    .groupBy(paidDay);
  const byDay: { day: string; revenue: number; orders: number }[] = [];
  for (let d = p.from; d <= p.to; d = addDays(d, 1)) {
    const r = byDayRows.find((x) => x.day === d);
    byDay.push({ day: d, revenue: r?.revenue ?? 0, orders: r?.orders ?? 0 });
  }

  const attention = await db
    .select({
      id: orders.id,
      number: orders.number,
      buyerName: orders.buyerName,
      productName: orders.productName,
    })
    .from(orders)
    .where(and(eq(orders.status, "paid"), eq(orders.needsAttention, true)));

  const emailFailures = await db
    .select({
      id: orders.id,
      number: orders.number,
      buyerEmail: orders.buyerEmail,
    })
    .from(orders)
    .where(
      and(
        eq(orders.status, "paid"),
        sql`${orders.emailSentAt} is null`,
        gte(orders.emailAttempts, 1),
      ),
    );

  return {
    totals: totals!,
    byProduct,
    byMethod,
    byDay,
    attention,
    emailFailures,
  };
}

/** Ocupação das sessões entre duas datas (vendidos, pendentes, entradas feitas). */
export async function sessionOccupancy(from: string, to: string) {
  await requireStaff();
  const db = getDb();
  const rows = await db
    .select({
      product: orders.productSlug,
      date: orders.visitDate,
      session: orders.sessionStart,
      paidSeats: sql<number>`coalesce(sum(${orders.seats}) filter (where ${orders.status} = 'paid'),0)::int`,
      pendingSeats: sql<number>`coalesce(sum(${orders.seats}) filter (where ${orders.status} = 'pending' and ${orders.expiresAt} > now()),0)::int`,
      orders: sql<number>`count(*) filter (where ${orders.status} = 'paid')::int`,
    })
    .from(orders)
    .where(
      and(
        gte(orders.visitDate, from),
        lte(orders.visitDate, to),
        inArray(orders.status, ["paid", "pending"]),
      ),
    )
    .groupBy(orders.productSlug, orders.visitDate, orders.sessionStart)
    .orderBy(orders.visitDate, orders.sessionStart);

  const checked = await db
    .select({
      product: orders.productSlug,
      date: orders.visitDate,
      session: orders.sessionStart,
      used: sql<number>`count(*) filter (where ${tickets.status} = 'used')::int`,
      total: sql<number>`count(*) filter (where ${tickets.status} <> 'void')::int`,
    })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(
      and(
        gte(orders.visitDate, from),
        lte(orders.visitDate, to),
        eq(orders.status, "paid"),
      ),
    )
    .groupBy(orders.productSlug, orders.visitDate, orders.sessionStart);

  const catalog = await loadCatalog();
  return rows.map((r) => {
    const product = catalog.find((p) => p.slug === r.product);
    const c = checked.find(
      (x) =>
        x.product === r.product && x.date === r.date && x.session === r.session,
    );
    return {
      ...r,
      name: product?.name.pt ?? r.product,
      capacity: product?.capacity ?? null,
      ticketsUsed: c?.used ?? 0,
      ticketsTotal: c?.total ?? 0,
    };
  });
}

export type OrderFilters = {
  q?: string;
  status?: string;
  visit?: string;
  page?: number;
};

export async function listOrders(f: OrderFilters, pageSize = 50) {
  await requireStaff();
  const db = getDb();
  const conds: SQL[] = [];
  const q = f.q?.trim();
  if (q) {
    const like = `%${q}%`;
    const asNumber = /^\d+$/.test(q) ? eq(orders.number, Number(q)) : undefined;
    conds.push(
      or(
        ilike(orders.buyerName, like),
        ilike(orders.buyerEmail, like),
        ilike(orders.buyerNif, like),
        asNumber,
      )!,
    );
  }
  if (
    f.status &&
    ["pending", "paid", "expired", "cancelled", "refunded"].includes(f.status)
  )
    conds.push(eq(orders.status, f.status as "paid"));
  if (f.visit && /^\d{4}-\d{2}-\d{2}$/.test(f.visit))
    conds.push(eq(orders.visitDate, f.visit));
  const where = conds.length ? and(...conds) : undefined;
  const page = Math.max(1, f.page ?? 1);
  const rows = await db
    .select()
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return {
    rows: rows.slice(0, pageSize),
    hasMore: rows.length > pageSize,
    page,
  };
}

export async function orderDetail(id: string) {
  await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o) return null;
  const [lines, tks, events, audit] = await Promise.all([
    db.select().from(orderLines).where(eq(orderLines.orderId, id)),
    db
      .select()
      .from(tickets)
      .where(eq(tickets.orderId, id))
      .orderBy(tickets.createdAt),
    db
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.orderId, id))
      .orderBy(desc(paymentEvents.receivedAt)),
    db
      .select()
      .from(auditLog)
      .where(eq(auditLog.orderId, id))
      .orderBy(desc(auditLog.createdAt)),
  ]);
  return { order: o, lines, tickets: tks, events, audit };
}

/** Todas as encomendas pagas/reembolsadas num período de visita (exportação CSV). */
export async function ordersForExport(from: string, to: string) {
  await requireStaff();
  const db = getDb();
  return db
    .select()
    .from(orders)
    .where(
      and(
        gte(orders.visitDate, from),
        lte(orders.visitDate, to),
        inArray(orders.status, ["paid", "refunded"]),
      ),
    )
    .orderBy(orders.visitDate, orders.sessionStart, orders.number);
}

/** Atividade do Museu num período (página Estatísticas): encomendas, entradas e visitas escolares. */
export async function activityStats(p: Period) {
  await requireStaff();
  const db = getDb();
  const lisbon = (c: AnyPgColumn) =>
    sql`(${c} at time zone 'Europe/Lisbon')::date`;
  const inPeriod = (c: AnyPgColumn) =>
    and(gte(lisbon(c), p.from), lte(lisbon(c), p.to));

  const [ordersCreated] = await db
    .select({
      all: sql<number>`count(*)::int`,
      paid: sql<number>`count(*) filter (where ${orders.status} = 'paid')::int`,
    })
    .from(orders)
    .where(inPeriod(orders.createdAt));

  const [checkins] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(tickets)
    .where(and(eq(tickets.status, "used"), inPeriod(tickets.usedAt)));

  const byLocale = await db
    .select({ locale: orders.locale, orders: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(eq(orders.status, "paid"), inPeriod(orders.paidAt)))
    .groupBy(orders.locale);

  const school = await db
    .select({
      status: schoolVisits.status,
      requests: sql<number>`count(*)::int`,
      students: sql<number>`coalesce(sum(${schoolVisits.students}),0)::int`,
    })
    .from(schoolVisits)
    .where(inPeriod(schoolVisits.createdAt))
    .groupBy(schoolVisits.status);

  return {
    ordersCreated: ordersCreated!,
    checkins: checkins!.n,
    byLocale,
    school,
  };
}
