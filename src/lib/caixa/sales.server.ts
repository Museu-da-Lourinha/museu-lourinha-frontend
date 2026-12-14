import { randomBytes } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  orderLines,
  orders,
  posSaleLines,
  posSales,
  shopProductImages,
  shopProducts,
  shopStockMovements,
  shopVariants,
  tickets,
  tillSessions,
  type PosSale,
  type PosSaleLine,
} from "@/lib/db/schema";
import type { Staff } from "@/lib/auth/session";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { addDays, isMuseumHoliday, lisbonToday, weekday } from "@/lib/bilheteira/availability";
import { lockSession, seatsTaken, ticketCode } from "@/lib/bilheteira/orders.server";
import { validNif } from "@/lib/bilheteira/invoice.server";
import { saleActive, vendusRef } from "@/lib/shop/catalog";
import { vendusStockEnabled } from "@/lib/shop/vendus-stock.server";
import { createDocument, findDocument, taxForRate, vendusConfig, type VendusConfig, type VendusDocument, type VendusItem } from "@/lib/vendus/client";

/**
 * Caixa da receção (backoffice): catálogo do dia, registo da venda e Fatura-Recibo no Vendus.
 *
 * Numa venda podem ir bilhetes de várias visitas/sessões e produtos da loja. Os bilhetes de
 * cada sessão ficam numa encomenda paga (conta para a lotação, já com entrada registada); o
 * stock dos produtos desce com um movimento "venda-loja". A fatura é uma só, a da venda.
 */

export type PosMethod = "numerario" | "cartao" | "mbway";
export const POS_METHODS: { value: PosMethod; label: string }[] = [
  { value: "numerario", label: "Numerário" },
  { value: "cartao", label: "Cartão (TPA)" },
  { value: "mbway", label: "MB WAY" },
];

/* ---------------- Catálogo do dia ---------------- */

export type PosTicketOption = {
  key: string;
  productSlug: string;
  productName: string;
  session: string;
  seatsLeft: number | null;
  types: { id: string; name: string; priceCents: number; seats: number }[];
};

export type PosShopOption = {
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  sku: string | null;
  ean: string | null;
  priceCents: number;
  vatRate: number;
  stock: number;
  /** Primeira imagem do produto (ou null). */
  image: string | null;
};

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Visitas do público com sessões hoje que ainda não acabaram (sem antecedência mínima). */
export async function posTicketOptions(): Promise<PosTicketOption[]> {
  const today = lisbonToday();
  const catalog = (await loadCatalog()).filter((p) => p.group === "publico" && p.active !== false);
  const out: PosTicketOption[] = [];
  const db = getDb();
  for (const p of catalog) {
    if (!p.weekdays.includes(weekday(today.date)) || isMuseumHoliday(today.date)) continue;
    const closed = (p.closures ?? []).filter((c) => c.date === today.date);
    if (closed.some((c) => !c.sessionStart)) continue;
    const types = p.tickets.filter((t) => t.active !== false && t.priceCents >= 0);
    if (!types.length) continue;
    for (const s of p.sessions) {
      if (closed.some((c) => c.sessionStart === s.start)) continue;
      const ends = s.end ? toMin(s.end) : toMin(s.start) + 60;
      if (ends <= today.minutes) continue;
      let seatsLeft: number | null = null;
      if (p.capacity != null) {
        const taken = await seatsTaken(db, p.slug, today.date, s.start);
        seatsLeft = Math.max(0, p.capacity - taken);
      }
      out.push({
        key: `${p.slug}|${s.start}`,
        productSlug: p.slug,
        productName: p.name.pt,
        session: s.start,
        seatsLeft,
        types: types.map((t) => ({ id: t.id, name: t.name.pt, priceCents: t.priceCents, seats: t.seats })),
      });
    }
  }
  return out;
}

/** Produtos da loja (com ou sem variantes), com o preço em vigor hoje. */
export async function posShopOptions(): Promise<PosShopOption[]> {
  const today = lisbonToday().date;
  const db = getDb();
  const prods = await db.select().from(shopProducts).orderBy(asc(shopProducts.namePt));
  const vars = await db.select().from(shopVariants).where(eq(shopVariants.active, true)).orderBy(asc(shopVariants.sort));
  const imgs = await db
    .select({ productId: shopProductImages.productId, url: shopProductImages.url })
    .from(shopProductImages)
    .orderBy(asc(shopProductImages.sort));
  const cover = new Map<string, string>();
  for (const i of imgs) if (!cover.has(i.productId)) cover.set(i.productId, i.url);
  const out: PosShopOption[] = [];
  for (const p of prods) {
    const price = saleActive(p, today) ? p.salePriceCents! : p.priceCents;
    const pv = vars.filter((v) => v.productId === p.id);
    if (!pv.length) {
      out.push({ key: p.id, productId: p.id, variantId: null, name: p.namePt, sku: p.sku, ean: p.ean, priceCents: price, vatRate: p.vatRate, stock: p.stock, image: cover.get(p.id) ?? null });
      continue;
    }
    for (const v of pv)
      out.push({
        key: `${p.id}|${v.id}`,
        productId: p.id,
        variantId: v.id,
        name: `${p.namePt} · ${v.namePt}`,
        sku: v.sku,
        ean: p.ean,
        priceCents: v.priceCents ?? price,
        vatRate: p.vatRate,
        stock: v.stock,
        image: cover.get(p.id) ?? null,
      });
  }
  return out;
}

/* ---------------- Registar a venda ---------------- */

export type PosCartLine =
  | { kind: "bilhete"; productSlug: string; session: string; ticketTypeId: string; qty: number }
  | { kind: "loja"; productId: string; variantId: string | null; qty: number };

export type PosSaleInput = {
  lines: PosCartLine[];
  method: PosMethod;
  cashGivenCents?: number | null;
  buyerName?: string;
  buyerNif?: string;
  buyerEmail?: string;
};

export class PosSaleRejected extends Error {}

export async function createPosSale(input: PosSaleInput, staff: Staff): Promise<PosSale> {
  const lines = input.lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 500);
  if (!lines.length) throw new PosSaleRejected("A venda está vazia.");
  if (!POS_METHODS.some((m) => m.value === input.method)) throw new PosSaleRejected("Escolha a forma de pagamento.");
  const nif = input.buyerNif?.replace(/\s/g, "") || null;
  if (nif && !validNif(nif)) throw new PosSaleRejected("O NIF não é válido.");
  const email = input.buyerEmail?.trim().toLowerCase().slice(0, 200) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new PosSaleRejected("O email não é válido.");
  const name = input.buyerName?.trim().slice(0, 120) || null;

  const today = lisbonToday();
  const catalog = await loadCatalog();
  const shopToday = lisbonToday().date;
  const db = getDb();

  const sale = await db.transaction(async (t) => {
    // Não se vende com a caixa fechada; a venda fica ligada à abertura de caixa.
    const [till] = await t.select({ id: tillSessions.id }).from(tillSessions).where(eq(tillSessions.status, "aberta")).for("share");
    if (!till) throw new PosSaleRejected("A caixa está fechada. Abra a caixa antes de vender.");

    type Line = { kind: "bilhete" | "loja"; refId: string; variantId: string | null; title: string; sku: string | null; qty: number; unitCents: number; vatRate: number | null; group?: string };
    const out: Line[] = [];

    // Bilhetes: agrupados por visita + sessão.
    const ticketGroups = new Map<string, { slug: string; session: string; items: { typeId: string; qty: number }[] }>();
    for (const l of lines) {
      if (l.kind !== "bilhete") continue;
      const k = `${l.productSlug}|${l.session}`;
      const g = ticketGroups.get(k) ?? { slug: l.productSlug, session: l.session, items: [] };
      g.items.push({ typeId: l.ticketTypeId, qty: l.qty });
      ticketGroups.set(k, g);
    }
    for (const [k, g] of ticketGroups) {
      const p = catalog.find((x) => x.slug === g.slug && x.group === "publico");
      if (!p || !p.sessions.some((s) => s.start === g.session)) throw new PosSaleRejected("Visita ou sessão desconhecida.");
      let seats = 0;
      for (const it of g.items) {
        const tt = p.tickets.find((x) => x.id === it.typeId && x.active !== false);
        if (!tt) throw new PosSaleRejected(`Tipo de bilhete desconhecido em ${p.name.pt}.`);
        seats += tt.seats * it.qty;
        out.push({ kind: "bilhete", refId: tt.id, variantId: null, title: `${p.name.pt} · ${tt.name.pt} · ${g.session}`, sku: null, qty: it.qty, unitCents: tt.priceCents, vatRate: null, group: k });
      }
      await lockSession(t, p.slug, today.date, g.session);
      if (p.capacity != null) {
        const taken = await seatsTaken(t, p.slug, today.date, g.session);
        if (taken + seats > p.capacity)
          throw new PosSaleRejected(`${p.name.pt} às ${g.session}: só há ${Math.max(0, p.capacity - taken)} lugares.`);
      }
    }

    // Loja: bloqueia as linhas de stock e confirma que chega.
    for (const l of lines) {
      if (l.kind !== "loja") continue;
      const [p] = await t.select().from(shopProducts).where(eq(shopProducts.id, l.productId)).for("update");
      if (!p) throw new PosSaleRejected("Produto da loja desconhecido.");
      const price = saleActive(p, shopToday) ? p.salePriceCents! : p.priceCents;
      if (l.variantId) {
        const [v] = await t.select().from(shopVariants).where(and(eq(shopVariants.id, l.variantId), eq(shopVariants.productId, p.id))).for("update");
        if (!v) throw new PosSaleRejected(`Variante desconhecida em ${p.namePt}.`);
        if (v.stock < l.qty) throw new PosSaleRejected(`${p.namePt} · ${v.namePt}: só há ${v.stock} em stock.`);
        out.push({ kind: "loja", refId: p.id, variantId: v.id, title: `${p.namePt} · ${v.namePt}`, sku: v.sku, qty: l.qty, unitCents: v.priceCents ?? price, vatRate: p.vatRate });
      } else {
        if (p.stock < l.qty) throw new PosSaleRejected(`${p.namePt}: só há ${p.stock} em stock.`);
        out.push({ kind: "loja", refId: p.id, variantId: null, title: p.namePt, sku: p.sku, qty: l.qty, unitCents: price, vatRate: p.vatRate });
      }
    }

    const totalCents = out.reduce((s, l) => s + l.qty * l.unitCents, 0);
    let cashGiven: number | null = null;
    let change: number | null = null;
    if (input.method === "numerario" && input.cashGivenCents != null) {
      if (input.cashGivenCents < totalCents) throw new PosSaleRejected("O valor entregue é inferior ao total.");
      cashGiven = input.cashGivenCents;
      change = cashGiven - totalCents;
    }

    const [s] = await t
      .insert(posSales)
      .values({
        method: input.method,
        totalCents,
        cashGivenCents: cashGiven,
        changeCents: change,
        buyerName: name,
        buyerNif: nif,
        buyerEmail: email,
        staffId: staff.id,
        staffEmail: staff.email,
        tillSessionId: till.id,
      })
      .returning();

    // Encomendas dos bilhetes (uma por sessão), já pagas e com entrada registada.
    const orderByGroup = new Map<string, string>();
    for (const [k, g] of ticketGroups) {
      const p = catalog.find((x) => x.slug === g.slug)!;
      const gl = out.filter((l) => l.group === k);
      const seats = gl.reduce((n, l) => n + l.qty * (p.tickets.find((x) => x.id === l.refId)?.seats ?? 1), 0);
      const now = new Date();
      const [o] = await t
        .insert(orders)
        .values({
          accessToken: randomBytes(24).toString("base64url"),
          status: "paid",
          productSlug: p.slug,
          productName: p.name.pt,
          visitDate: today.date,
          sessionStart: g.session,
          seats,
          totalCents: gl.reduce((n, l) => n + l.qty * l.unitCents, 0),
          buyerName: name ?? "Venda na receção",
          buyerEmail: email ?? "",
          buyerNif: nif,
          locale: "pt",
          expiresAt: now,
          paidAt: now,
          paymentMethod: `POS-${input.method}`,
          posSaleId: s.id,
        })
        .returning({ id: orders.id });
      orderByGroup.set(k, o.id);
      for (const l of gl) {
        const tt = p.tickets.find((x) => x.id === l.refId)!;
        const [ol] = await t
          .insert(orderLines)
          .values({ orderId: o.id, ticketTypeId: tt.id, ticketName: tt.name.pt, qty: l.qty, unitCents: l.unitCents, totalCents: l.qty * l.unitCents, seatsPerUnit: tt.seats })
          .returning({ id: orderLines.id });
        await t.insert(tickets).values(
          Array.from({ length: l.qty }, () => ({ orderId: o.id, orderLineId: ol.id, code: ticketCode(), status: "used" as const, usedAt: now, usedBy: staff.email })),
        );
      }
    }

    // Stock da loja.
    for (const l of out) {
      if (l.kind !== "loja") continue;
      const table = l.variantId ? shopVariants : shopProducts;
      const where = l.variantId ? eq(shopVariants.id, l.variantId) : eq(shopProducts.id, l.refId);
      const [after] = await t
        .update(table)
        .set({ stock: sql`${table.stock} - ${l.qty}` })
        .where(where)
        .returning({ stock: table.stock });
      await t.insert(shopStockMovements).values({
        productId: l.refId,
        variantId: l.variantId,
        delta: -l.qty,
        after: after.stock,
        reason: "venda-loja",
        note: `Caixa · venda n.º ${s.number}`,
        userEmail: staff.email,
      });
    }

    await t.insert(posSaleLines).values(
      out.map((l, i) => ({
        saleId: s.id,
        sort: i,
        kind: l.kind,
        refId: l.refId,
        variantId: l.variantId,
        orderId: l.group ? orderByGroup.get(l.group) ?? null : null,
        title: l.title,
        sku: l.sku,
        qty: l.qty,
        unitCents: l.unitCents,
        totalCents: l.qty * l.unitCents,
        vatRate: l.vatRate,
      })),
    );
    return s;
  });

  await invoicePosSale(sale.id);
  return sale;
}

/* ---------------- Fatura no Vendus ---------------- */

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;
const euros = (cents: number) => Math.round(cents) / 100;

/** Chave em VENDUS_PAYMENT_IDS para cada forma de pagamento da receção. */
const PAYMENT_KEY: Record<PosMethod, string> = { numerario: "CASH", cartao: "CARD", mbway: "MBWAY" };

export function posInvoicingEnabled(): boolean {
  return vendusConfig() !== null;
}

/** Linhas da venda que entram na fatura, pela ordem da fatura (a NC usa esta ordem). */
export const invoicedPosLines = <L extends { unitCents: number; sort: number }>(lines: L[]) =>
  [...lines].sort((a, b) => a.sort - b.sort).filter((l) => l.unitCents > 0);

/** Linha da venda como artigo do Vendus (FR e NC). */
export function posVendusItem(cfg: VendusConfig, l: PosSaleLine, qty = l.qty): VendusItem {
  const tax = l.kind === "bilhete" ? cfg.tax : taxForRate(l.vatRate ?? 23);
  if (!tax) throw new Error("VENDUS_TICKET_TAX não está definido (obrigatório em modo normal)");
  return {
    reference: l.kind === "bilhete" ? `bilhete-${l.refId}`.slice(0, 30) : vendusRef(l.sku, l.variantId ?? l.refId),
    title: l.title.slice(0, 120),
    qty,
    gross_price: euros(l.unitCents),
    type_id: l.kind === "bilhete" ? "S" : "P",
    tax_id: tax.id,
    ...(tax.exemption ? { tax_exemption: tax.exemption } : {}),
  };
}

/** Emite (ou recupera) a FR da venda. Nunca lança. */
export async function invoicePosSale(saleId: string): Promise<"issued" | "skipped" | "failed"> {
  const cfg = vendusConfig();
  if (!cfg) return "skipped";
  const db = getDb();
  const [s] = await db
    .update(posSales)
    .set({ invoiceLockedAt: new Date() })
    .where(
      and(
        eq(posSales.id, saleId),
        eq(posSales.status, "paga"),
        gt(posSales.totalCents, 0),
        isNull(posSales.invoiceRef),
        or(isNull(posSales.invoiceLockedAt), lt(posSales.invoiceLockedAt, sql`now() - make_interval(mins => ${LOCK_MINUTES})`)),
      ),
    )
    .returning();
  if (!s) return "skipped";

  const ref = `C${s.number}`;
  try {
    const lines = await db.select().from(posSaleLines).where(eq(posSaleLines.saleId, s.id)).orderBy(asc(posSaleLines.sort));
    const items: VendusItem[] = invoicedPosLines(lines).map((l) => posVendusItem(cfg, l));

    let doc: VendusDocument | null = s.invoiceAttempts > 0 ? await findDocument(cfg, ref) : null;
    if (!doc) {
      const pid = cfg.paymentIds[PAYMENT_KEY[s.method]] || cfg.paymentIds["*"];
      const nif = validNif(s.buyerNif) ? s.buyerNif : undefined;
      doc = await createDocument(
        cfg,
        {
          type: "FR",
          external_reference: ref,
          tx_id: `caixa-${s.number}`,
          // Com o stock no Vendus, os artigos da loja saem de lá (os bilhetes não têm stock).
          stock_operation: vendusStockEnabled() ? "out" : "none",
          items,
          ...(pid ? { payments: [{ id: pid, amount: euros(s.totalCents) }] } : {}),
          // Sem NIF, nome nem email: consumidor final, sem cliente. Sem NIF, o Vendus exige um
          // nome. Com email, o Vendus envia a fatura.
          ...(nif || s.buyerName || s.buyerEmail
            ? {
                client: {
                  ...(s.buyerName ? { name: s.buyerName } : nif ? {} : { name: "Consumidor final" }),
                  ...(nif ? { fiscal_id: nif } : {}),
                  ...(s.buyerEmail ? { email: s.buyerEmail, send_email: "yes" as const } : { send_email: "no" as const }),
                },
              }
            : {}),
        },
        { registerId: cfg.posRegisterId },
      );
    }

    const now = new Date();
    await db
      .update(posSales)
      .set({ invoiceRef: doc.number, invoicedAt: now, vendusDocumentId: doc.id, invoiceError: null, invoiceAttempts: s.invoiceAttempts + 1, invoiceLockedAt: null })
      .where(eq(posSales.id, s.id));
    // As encomendas dos bilhetes mostram a mesma fatura.
    await db.update(orders).set({ invoiceRef: doc.number, invoicedAt: now, vendusDocumentId: doc.id }).where(eq(orders.posSaleId, s.id));
    return "issued";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[caixa] fatura no Vendus falhou", s.number, msg);
    await db
      .update(posSales)
      .set({ invoiceError: msg.slice(0, 500), invoiceAttempts: s.invoiceAttempts + 1, invoiceLockedAt: null })
      .where(eq(posSales.id, s.id));
    return "failed";
  }
}

/** Faturas da caixa por emitir (últimos 7 dias, até 5 tentativas). */
export async function retryPosInvoices(): Promise<number> {
  if (!posInvoicingEnabled()) return 0;
  const due = await getDb()
    .select({ id: posSales.id })
    .from(posSales)
    .where(
      and(
        eq(posSales.status, "paga"),
        gt(posSales.totalCents, 0),
        isNull(posSales.invoiceRef),
        lt(posSales.invoiceAttempts, MAX_ATTEMPTS),
        lt(posSales.createdAt, sql`now() - interval '2 minutes'`),
        gt(posSales.createdAt, sql`now() - interval '7 days'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const s of due) if ((await invoicePosSale(s.id)) === "issued") n++;
  return n;
}

/* ---------------- Consultas ---------------- */

export async function posSalesOn(date: string) {
  const db = getDb();
  const from = sql`(${date}::date)::timestamp at time zone 'Europe/Lisbon'`;
  const to = sql`((${addDays(date, 1)})::date)::timestamp at time zone 'Europe/Lisbon'`;
  const sales = await db
    .select()
    .from(posSales)
    .where(and(sql`${posSales.createdAt} >= ${from}`, sql`${posSales.createdAt} < ${to}`))
    .orderBy(sql`${posSales.createdAt} desc`);
  const lines = sales.length
    ? await db.select().from(posSaleLines).where(inArray(posSaleLines.saleId, sales.map((s) => s.id))).orderBy(asc(posSaleLines.sort))
    : [];
  return sales.map((s) => ({ ...s, lines: lines.filter((l) => l.saleId === s.id) }));
}

export async function posSaleDetail(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const [s] = await db.select().from(posSales).where(eq(posSales.id, id));
  if (!s) return null;
  const lines = await db.select().from(posSaleLines).where(eq(posSaleLines.saleId, id)).orderBy(asc(posSaleLines.sort));
  return { sale: s, lines };
}
