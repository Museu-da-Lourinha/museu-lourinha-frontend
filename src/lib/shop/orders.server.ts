import { randomBytes } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  paymentEvents,
  shopOrderLines,
  shopOrders,
  shopProductImages,
  shopProducts,
  shopShippingRates,
  shopShippingZones,
  shopStockMovements,
  shopVariants,
  type ShopOrder,
  type ShopOrderLine,
} from "@/lib/db/schema";
import { getPaymentProvider } from "@/lib/bilheteira/payments";
import { syncStockFromVendus, vendusStockEnabled } from "./vendus-stock.server";
import type { ConfirmedPayment } from "@/lib/bilheteira/payments/types";
import { saleActive } from "./catalog";
import { isCountry } from "./countries";
import {
  MAX_LINES,
  MAX_QTY_PER_LINE,
  lineKey,
  ptRegion,
  type Delivery,
  type Quote,
  type QuoteError,
  type QuoteInput,
  type QuoteLine,
  type QuoteShipping,
} from "./checkout";

/**
 * Encomendas da loja online (só servidor).
 *
 * - O stock sai quando a encomenda é criada (movimento "venda-online") e volta se ela expirar
 *   sem pagamento ("libertacao"): a loja física e a online nunca vendem a mesma peça.
 * - Os portes calculam-se pelo peso e pela zona dos CTT (tabela em Loja → Envios).
 * - Só o callback da ifthenpay (ou a reconciliação) marca a encomenda como paga.
 * - Números a partir de 500000001: o callback da ifthenpay distingue-as dos bilhetes e das quotas.
 */

export const SHOP_NUMBER_START = 500_000_001;
export const isShopPayment = (n: number) => n >= SHOP_NUMBER_START && n < 900_000_001;

const HOLD_MINUTES = Number(process.env.LOJA_HOLD_MINUTES ?? 60);
const MAX_PENDING_PER_EMAIL = 2;
const MAX_PENDING_PER_IP = 4;

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const token = () => randomBytes(24).toString("base64url");

const todayLisbon = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export class ShopOrderRejected extends Error {
  constructor(public errors: (QuoteError | { code: "shipping"; problem: string } | { code: "too-many-pending" } | { code: "adult" })[]) {
    super("shop order rejected");
  }
}

/* ---------------- Orçamento (carrinho + portes) ---------------- */

/** Linhas do carrinho com preços, stock e pesos atuais (só produtos publicados). */
async function priceLines(db: Db | Tx, items: QuoteInput["items"]): Promise<{ lines: QuoteLine[]; errors: QuoteError[] }> {
  const wanted = new Map<string, { productId: string; variantId: string | null; qty: number }>();
  for (const i of items.slice(0, MAX_LINES)) {
    const qty = Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.floor(i.qty)));
    if (!qty) continue;
    const k = lineKey(i);
    wanted.set(k, { productId: i.productId, variantId: i.variantId, qty: (wanted.get(k)?.qty ?? 0) + qty });
  }
  const ids = [...new Set([...wanted.values()].map((w) => w.productId))].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!ids.length) return { lines: [], errors: wanted.size ? [...wanted.keys()].map((key) => ({ code: "unavailable" as const, key })) : [] };

  const [prods, vars, imgs] = await Promise.all([
    db.select().from(shopProducts).where(and(inArray(shopProducts.id, ids), eq(shopProducts.status, "published"))),
    db.select().from(shopVariants).where(and(inArray(shopVariants.productId, ids), eq(shopVariants.active, true))),
    db.select().from(shopProductImages).where(inArray(shopProductImages.productId, ids)).orderBy(asc(shopProductImages.sort)),
  ]);
  const today = todayLisbon();
  const lines: QuoteLine[] = [];
  const errors: QuoteError[] = [];
  for (const [key, w] of wanted) {
    const p = prods.find((x) => x.id === w.productId);
    const pv = vars.filter((v) => v.productId === w.productId);
    const v = w.variantId ? pv.find((x) => x.id === w.variantId) : null;
    // Produto retirado, variante inexistente, ou produto com variantes pedido sem variante.
    if (!p || (w.variantId && !v) || (!w.variantId && pv.length)) {
      errors.push({ code: "unavailable", key });
      continue;
    }
    const base = saleActive(p, today) ? p.salePriceCents! : p.priceCents;
    const unit = v?.priceCents ?? base;
    const stock = v ? v.stock : p.stock;
    if (w.qty > stock) errors.push({ code: "stock", key, left: Math.max(0, stock) });
    lines.push({
      key,
      productId: p.id,
      variantId: v?.id ?? null,
      slug: p.slug,
      name: { pt: p.namePt, en: p.nameEn },
      variant: v ? { pt: v.namePt, en: v.nameEn } : null,
      image: imgs.find((i) => i.productId === p.id)?.url ?? null,
      sku: v ? v.sku : p.sku,
      unitCents: unit,
      qty: w.qty,
      totalCents: unit * w.qty,
      stock: Math.max(0, stock),
      vatRate: p.vatRate,
      weightGrams: p.weightGrams ?? 0,
      alcohol: p.alcohol,
      pickupOnly: p.pickupOnly,
    });
  }
  return { lines, errors };
}

/** Portes pelos CTT: zona (código postal em Portugal, país no estrangeiro) e escalão de peso. */
async function shippingFor(
  db: Db | Tx,
  q: { delivery: Delivery; country?: string; postalCode?: string; lines: QuoteLine[]; itemsCents: number; weightGrams: number },
): Promise<QuoteShipping & { zoneName?: string }> {
  if (q.delivery === "levantamento") return { ok: true, cents: 0, zone: null, free: false };
  if (q.lines.some((l) => l.pickupOnly)) return { ok: false, problem: "pickup-only" };
  const country = (q.country ?? "").toUpperCase();
  if (!country || !isCountry(country)) return { ok: false, problem: "need-address" };
  if (country !== "PT" && q.lines.some((l) => l.alcohol)) return { ok: false, problem: "alcohol-abroad" };
  if (q.lines.some((l) => !l.weightGrams)) return { ok: false, problem: "no-weight" };

  const zones = await db.select().from(shopShippingZones).where(eq(shopShippingZones.active, true)).orderBy(asc(shopShippingZones.sort));
  let zone;
  if (country === "PT") {
    if (!q.postalCode) return { ok: false, problem: "need-address" };
    const region = ptRegion(q.postalCode);
    if (!region) return { ok: false, problem: "postal-code" };
    zone = zones.find((z) => z.kind === region);
  } else {
    const intl = zones.filter((z) => z.kind === "internacional");
    zone = intl.find((z) => z.countries.includes(country)) ?? intl.find((z) => z.rest);
  }
  if (!zone) return { ok: false, problem: "no-zone" };
  const rates = await db
    .select()
    .from(shopShippingRates)
    .where(and(eq(shopShippingRates.zoneId, zone.id), sql`${shopShippingRates.maxGrams} >= ${q.weightGrams}`))
    .orderBy(asc(shopShippingRates.maxGrams))
    .limit(1);
  if (!rates.length) return { ok: false, problem: "no-rate" };
  const free = zone.freeFromCents != null && q.itemsCents >= zone.freeFromCents;
  return { ok: true, cents: free ? 0 : rates[0].priceCents, zone: { pt: zone.namePt, en: zone.nameEn }, free, zoneName: zone.namePt };
}

export async function quoteCart(input: QuoteInput, db: Db | Tx = getDb()): Promise<Quote & { zoneName?: string }> {
  const { lines, errors } = await priceLines(db, input.items);
  const itemsCents = lines.reduce((s, l) => s + l.totalCents, 0);
  const weightGrams = lines.reduce((s, l) => s + l.weightGrams * l.qty, 0);
  if (!lines.length && !errors.length) errors.push({ code: "empty" });
  const shipping = await shippingFor(db, { ...input, lines, itemsCents, weightGrams });
  const { zoneName, ...ship } = shipping as QuoteShipping & { zoneName?: string };
  return {
    lines,
    itemsCents,
    weightGrams,
    alcohol: lines.some((l) => l.alcohol),
    pickupOnly: lines.some((l) => l.pickupOnly),
    shipping: ship,
    totalCents: ship.ok ? itemsCents + ship.cents : null,
    errors,
    zoneName,
  };
}

/* ---------------- Stock ---------------- */

/** Muda o stock de uma linha e regista o movimento. delta < 0: sai; > 0: volta. */
async function moveStock(t: Tx, l: { productId: string | null; variantId: string | null }, delta: number, reason: string, note: string) {
  if (!l.productId || !delta) return;
  let after: number | undefined;
  if (l.variantId) {
    const [r] = await t
      .update(shopVariants)
      .set({ stock: sql`${shopVariants.stock} + ${delta}` })
      .where(eq(shopVariants.id, l.variantId))
      .returning({ stock: shopVariants.stock });
    after = r?.stock;
  } else {
    const [r] = await t
      .update(shopProducts)
      .set({ stock: sql`${shopProducts.stock} + ${delta}` })
      .where(eq(shopProducts.id, l.productId))
      .returning({ stock: shopProducts.stock });
    after = r?.stock;
  }
  if (after === undefined) return;
  await t.insert(shopStockMovements).values({ productId: l.productId, variantId: l.variantId, delta, after, reason, note });
}

/* ---------------- Criar encomenda ---------------- */

export type CreateShopOrderInput = QuoteInput & {
  buyer: { name: string; email: string; phone?: string; nif?: string };
  address?: { name: string; address: string; address2?: string; postalCode: string; city: string; country: string };
  adult?: boolean;
  note?: string;
  locale: string;
  clientIp?: string | null;
};

export async function createShopOrder(input: CreateShopOrderInput, site: string): Promise<{ order: ShopOrder; redirectUrl: string }> {
  const db = getDb();
  // O cron só corre uma vez por dia: as encomendas abandonadas libertam o stock aqui.
  await expireShopOrders();
  const email = input.buyer.email.trim().toLowerCase();
  const ip = input.clientIp?.trim() || null;
  const ship = input.delivery === "envio" ? input.address : undefined;

  const [pend] = await db
    .select({
      byEmail: sql<number>`count(*) filter (where lower(${shopOrders.buyerEmail}) = ${email})::int`,
      byIp: ip ? sql<number>`count(*) filter (where ${shopOrders.clientIp} = ${ip})::int` : sql<number>`0`,
    })
    .from(shopOrders)
    .where(and(eq(shopOrders.status, "pending"), gt(shopOrders.expiresAt, sql`now()`)));
  if ((pend?.byEmail ?? 0) >= MAX_PENDING_PER_EMAIL || (pend?.byIp ?? 0) >= MAX_PENDING_PER_IP) throw new ShopOrderRejected([{ code: "too-many-pending" }]);

  const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000);

  // Stock vindo do Vendus (o POS também vende): lê já o dos artigos do carrinho. Se o Vendus
  // não responder, segue com o último stock lido (não se perdem vendas por causa disso).
  if (vendusStockEnabled()) {
    const ids = [...new Set(input.items.map((i) => i.productId))].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
    await syncStockFromVendus({ productIds: ids }).catch((e) => console.error("[loja] stock do Vendus no checkout", e));
  }

  const order = await db.transaction(async (t) => {
    // Um pedido de cada vez a mexer no stock da loja: dois clientes não levam a última peça.
    await t.execute(sql`select pg_advisory_xact_lock(hashtext('loja-stock'))`);
    const q = await quoteCart({ items: input.items, delivery: input.delivery, country: ship?.country, postalCode: ship?.postalCode }, t);
    if (q.errors.length) throw new ShopOrderRejected(q.errors);
    if (!q.shipping.ok) throw new ShopOrderRejected([{ code: "shipping", problem: q.shipping.problem }]);
    if (q.alcohol && !input.adult) throw new ShopOrderRejected([{ code: "adult" }]);

    const [o] = await t
      .insert(shopOrders)
      .values({
        accessToken: token(),
        delivery: input.delivery,
        buyerName: input.buyer.name.trim(),
        buyerEmail: email,
        buyerPhone: input.buyer.phone?.trim() || null,
        buyerNif: input.buyer.nif?.replace(/\s/g, "") || null,
        shipName: ship?.name.trim() ?? null,
        shipAddress: ship?.address.trim() ?? null,
        shipAddress2: ship?.address2?.trim() || null,
        shipPostalCode: ship?.postalCode.trim() ?? null,
        shipCity: ship?.city.trim() ?? null,
        shipCountry: ship?.country.toUpperCase() ?? null,
        shipZoneName: q.zoneName ?? null,
        weightGrams: q.weightGrams,
        itemsCents: q.itemsCents,
        shippingCents: q.shipping.cents,
        totalCents: q.itemsCents + q.shipping.cents,
        adult: !!input.adult,
        note: input.note?.trim().slice(0, 500) || null,
        locale: input.locale,
        clientIp: ip,
        expiresAt,
      })
      .returning();
    await t.insert(shopOrderLines).values(
      q.lines.map((l, i) => ({
        orderId: o.id,
        productId: l.productId,
        variantId: l.variantId,
        title: l.variant ? `${l.name.pt} · ${l.variant.pt}` : l.name.pt,
        sku: l.sku,
        qty: l.qty,
        unitCents: l.unitCents,
        totalCents: l.totalCents,
        vatRate: l.vatRate,
        weightGrams: l.weightGrams,
        sort: i,
      })),
    );
    for (const l of q.lines) await moveStock(t, l, -l.qty, "venda-online", `Encomenda online #${o.number}`);
    return o;
  });

  const orderPage = `${site}/${input.locale}/loja-online/encomenda/${order.id}?t=${order.accessToken}`;
  try {
    const link = await getPaymentProvider().createLink({
      orderNumber: order.number,
      amountCents: order.totalCents,
      description: `Museu da Lourinhã · Loja · #${order.number}`,
      locale: input.locale,
      expiresOn: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(expiresAt),
      successUrl: `${orderPage}&r=ok`,
      errorUrl: `${orderPage}&r=erro`,
      cancelUrl: `${orderPage}&r=cancelado`,
      closeUrl: `${site}/${input.locale}/loja-online`,
    });
    await db.update(shopOrders).set({ paymentUrl: link.url, paymentPin: link.pin ?? null }).where(eq(shopOrders.id, order.id));
    return { order, redirectUrl: link.url };
  } catch (e) {
    // Sem link de pagamento: anula e devolve o stock.
    await releaseOrder(order.id, "cancelled");
    throw e;
  }
}

/** Encomenda por pagar → expirada/anulada, com o stock de volta. Só se ainda estiver pendente. */
async function releaseOrder(id: string, status: "expired" | "cancelled"): Promise<{ url: string | null } | null> {
  return getDb().transaction(async (t) => {
    const [o] = await t
      .update(shopOrders)
      .set({ status })
      .where(and(eq(shopOrders.id, id), eq(shopOrders.status, "pending")))
      .returning();
    if (!o) return null;
    const lines = await t.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id));
    for (const l of lines) await moveStock(t, l, l.qty, "libertacao", `Encomenda online #${o.number} (${status === "expired" ? "expirou" : "anulada"})`);
    return { url: o.paymentUrl };
  });
}

/** Backoffice: anula uma encomenda ainda por pagar e devolve o stock. */
export async function cancelPendingShopOrder(id: string): Promise<boolean> {
  return (await releaseOrder(id, "cancelled")) !== null;
}

/* ---------------- Pagamento ---------------- */

export type ShopPaidOutcome = "paid" | "already-paid" | "unknown-order" | "amount-mismatch" | "not-payable";

/**
 * Confirma o pagamento. Idempotente. Se a encomenda já tinha expirado (stock devolvido), o stock
 * volta a sair; se não chegar, fica paga mas marcada para o backoffice resolver.
 */
export async function markShopPaid(p: ConfirmedPayment, source: string): Promise<{ outcome: ShopPaidOutcome; orderId?: string }> {
  return getDb().transaction(async (t) => {
    const [o] = await t.select().from(shopOrders).where(eq(shopOrders.number, p.orderNumber)).for("update");
    const log = (outcome: string) => t.insert(paymentEvents).values({ orderId: null, source: `loja:${source}`, outcome, payload: p });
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
    if (o.status !== "pending") {
      await t.execute(sql`select pg_advisory_xact_lock(hashtext('loja-stock'))`);
      const lines = await t.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id));
      for (const l of lines) {
        const left = l.variantId
          ? (await t.select({ s: shopVariants.stock }).from(shopVariants).where(eq(shopVariants.id, l.variantId)))[0]?.s
          : l.productId
            ? (await t.select({ s: shopProducts.stock }).from(shopProducts).where(eq(shopProducts.id, l.productId)))[0]?.s
            : undefined;
        if (left === undefined || left < l.qty) needsAttention = true;
        await moveStock(t, l, -l.qty, "venda-online", `Encomenda online #${o.number} (paga depois de expirar)`);
      }
    }
    await t
      .update(shopOrders)
      .set({ status: "paid", paidAt: new Date(), paymentMethod: p.method, needsAttention })
      .where(eq(shopOrders.id, o.id));
    await log(needsAttention ? "paid-no-stock" : "paid");
    return { outcome: "paid", orderId: o.id };
  });
}

/** Encomenda para a página pública (só com o token certo). */
export async function getShopOrderForPage(id: string, accessToken: string): Promise<{ order: ShopOrder; lines: ShopOrderLine[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const [o] = await db.select().from(shopOrders).where(eq(shopOrders.id, id));
  if (!o || o.accessToken !== accessToken) return null;
  const lines = await db.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id)).orderBy(asc(shopOrderLines.sort));
  return { order: o, lines };
}

/** Pendentes fora do prazo → expiradas, stock de volta, links desativados. */
export async function expireShopOrders(): Promise<number> {
  const due = await getDb()
    .select({ id: shopOrders.id })
    .from(shopOrders)
    .where(and(eq(shopOrders.status, "pending"), lt(shopOrders.expiresAt, sql`now()`)))
    .limit(200);
  const provider = getPaymentProvider();
  let n = 0;
  for (const o of due) {
    const r = await releaseOrder(o.id, "expired");
    if (r) {
      n++;
      if (r.url) await provider.disableLink(r.url);
    }
  }
  return n;
}

/** Pagamentos da reconciliação diária que caem no intervalo da loja. */
export async function applyShopReconciliation(payments: ConfirmedPayment[]): Promise<number> {
  const mine = payments.filter((p) => isShopPayment(p.orderNumber));
  if (!mine.length) return 0;
  const open = await getDb()
    .select({ number: shopOrders.number })
    .from(shopOrders)
    .where(and(inArray(shopOrders.number, mine.map((p) => p.orderNumber)), inArray(shopOrders.status, ["pending", "expired", "cancelled"])));
  let n = 0;
  for (const o of open) {
    const r = await markShopPaid(mine.find((p) => p.orderNumber === o.number)!, "reconciliation");
    if (r.outcome === "paid" && r.orderId) {
      n++;
      await afterShopOrderPaid(r.orderId);
    }
  }
  return n;
}

/* ---------------- Depois de paga ---------------- */

/** Fatura no Vendus, email ao cliente e aviso ao Museu. Nunca lança. */
export async function afterShopOrderPaid(orderId: string): Promise<void> {
  const { invoiceShopOrder } = await import("./invoice.server");
  const { sendShopEmails } = await import("./email.server");
  await invoiceShopOrder(orderId);
  await sendShopEmails(orderId);
}

/** Emails e faturas que falharam (tarefa agendada). */
export async function retryShopFollowUps(): Promise<{ invoices: number; emails: number }> {
  const { retryShopInvoices } = await import("./invoice.server");
  const { sendShopEmails } = await import("./email.server");
  const invoices = await retryShopInvoices();
  const due = await getDb()
    .select({ id: shopOrders.id })
    .from(shopOrders)
    .where(
      and(
        eq(shopOrders.status, "paid"),
        isNull(shopOrders.emailSentAt),
        lt(shopOrders.emailAttempts, 5),
        lt(shopOrders.paidAt, sql`now() - interval '2 minutes'`),
      ),
    )
    .limit(50);
  let emails = 0;
  for (const o of due) if (await sendShopEmails(o.id)) emails++;
  return { invoices, emails };
}
