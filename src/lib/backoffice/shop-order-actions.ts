"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { type Staff, requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, shopOrders, shopShippingRates, shopShippingZones } from "@/lib/db/schema";
import { invoiceShopOrder } from "@/lib/shop/invoice.server";
import { sendShopEmails } from "@/lib/shop/email.server";
import { isCountry } from "@/lib/shop/countries";
import { parseEuro } from "@/lib/shop/catalog";
import { cancelPendingShopOrder } from "@/lib/shop/orders.server";

/** Ações do backoffice para as encomendas da loja online e a tabela de portes. Ficam no audit_log. */

/** O audit_log.order_id só aponta para encomendas da bilheteira: a da loja vai em details.shopOrderId. */
async function audit(staff: Staff, action: string, shopOrderId: string | null, details: Record<string, unknown> = {}) {
  await getDb()
    .insert(auditLog)
    .values({ userId: staff.id, userEmail: staff.email, action, orderId: null, details: { ...(shopOrderId ? { shopOrderId } : {}), ...details } });
}

const back = (id: string) => revalidatePath(`/backoffice/loja/encomendas/${id}`);

export type FulfillmentStep = "preparado" | "enviado" | "entregue" | "novo";

/** Avança (ou recua) a preparação de uma encomenda paga. "enviado" pode levar o código dos CTT. */
export async function setShopFulfillment(orderId: string, step: FulfillmentStep, form?: FormData) {
  const staff = await requirePerm("loja.encomendas");
  const tracking = String(form?.get("tracking") ?? "").trim().slice(0, 60) || null;
  const now = new Date();
  const [o] = await getDb()
    .update(shopOrders)
    .set({
      fulfillment: step,
      ...(step === "preparado" ? { preparedAt: now } : {}),
      ...(step === "enviado" ? { shippedAt: now, ...(tracking ? { trackingCode: tracking } : {}) } : {}),
      ...(step === "entregue" ? { deliveredAt: now } : {}),
    })
    .where(and(eq(shopOrders.id, orderId), eq(shopOrders.status, "paid")))
    .returning({ number: shopOrders.number });
  if (o) await audit(staff, `loja-${step}`, orderId, { number: o.number, tracking });
  back(orderId);
  revalidatePath("/backoffice/loja/encomendas");
}

export async function saveShopStaffNote(orderId: string, form: FormData) {
  const staff = await requirePerm("loja.encomendas");
  const note = String(form.get("note") ?? "").trim().slice(0, 1000) || null;
  const [o] = await getDb().update(shopOrders).set({ staffNote: note }).where(eq(shopOrders.id, orderId)).returning({ number: shopOrders.number });
  if (o) await audit(staff, "loja-nota", orderId, { number: o.number });
  back(orderId);
}

export async function retryShopInvoice(orderId: string) {
  const staff = await requirePerm("extra.problemas");
  const result = await invoiceShopOrder(orderId);
  await audit(staff, "loja-fatura", orderId, { result });
  back(orderId);
}

export async function resendShopEmail(orderId: string) {
  const staff = await requirePerm("extra.problemas");
  const ok = await sendShopEmails(orderId, { force: true });
  await audit(staff, "loja-email", orderId, { ok });
  back(orderId);
}

export async function resolveShopAttention(orderId: string) {
  const staff = await requirePerm("extra.problemas");
  await getDb().update(shopOrders).set({ needsAttention: false }).where(eq(shopOrders.id, orderId));
  await audit(staff, "loja-alerta-resolvido", orderId);
  back(orderId);
}

export async function cancelShopOrder(orderId: string) {
  const staff = await requirePerm("extra.reembolsos");
  const ok = await cancelPendingShopOrder(orderId);
  await audit(staff, "loja-anulada", orderId, { ok });
  back(orderId);
}

/* ---------------- Portes (zonas dos CTT) ---------------- */

export type ZoneFormState = { error?: string; ok?: string };

/**
 * Guarda uma zona: nomes, países (internacionais), portes grátis e escalões de peso.
 * Escalões: campos rate_kg_N / rate_eur_N ("até X kg" custa Y €).
 */
export async function saveShippingZone(zoneId: string, _: ZoneFormState, form: FormData): Promise<ZoneFormState> {
  const staff = await requirePerm("loja.envios");
  const db = getDb();
  const [zone] = await db.select().from(shopShippingZones).where(eq(shopShippingZones.id, zoneId));
  if (!zone) return { error: "Zona não encontrada." };

  const namePt = String(form.get("namePt") ?? "").trim().slice(0, 80);
  const nameEn = String(form.get("nameEn") ?? "").trim().slice(0, 80) || null;
  if (!namePt) return { error: "Indique o nome da zona." };
  const free = parseEuro(String(form.get("freeFrom") ?? ""));
  if (Number.isNaN(free)) return { error: "Valor dos portes grátis inválido." };
  const countries = zone.kind === "internacional" ? form.getAll("country").map(String).filter(isCountry) : [];

  const rates: { maxGrams: number; priceCents: number }[] = [];
  for (const [k, v] of form.entries()) {
    const m = /^rate_kg_(\d+)$/.exec(k);
    if (!m) continue;
    const kg = String(v).trim().replace(",", ".");
    const eurRaw = String(form.get(`rate_eur_${m[1]}`) ?? "");
    if (!kg && !eurRaw.trim()) continue;
    const grams = Math.round(Number(kg) * 1000);
    const price = parseEuro(eurRaw);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 100_000) return { error: `Peso inválido: "${kg}". Use kg, ex.: 0,5 ou 2.` };
    if (price == null || Number.isNaN(price)) return { error: `Preço inválido no escalão até ${kg} kg.` };
    rates.push({ maxGrams: grams, priceCents: price });
  }
  rates.sort((a, b) => a.maxGrams - b.maxGrams);
  if (new Set(rates.map((r) => r.maxGrams)).size !== rates.length) return { error: "Há dois escalões com o mesmo peso." };

  // Um país só pode estar numa zona.
  if (countries.length) {
    const others = await db.select().from(shopShippingZones).where(eq(shopShippingZones.kind, "internacional"));
    const clash = others.filter((z) => z.id !== zone.id).flatMap((z) => z.countries.filter((c) => countries.includes(c)).map((c) => `${c} (${z.namePt})`));
    if (clash.length) return { error: `Estes países já estão noutra zona: ${clash.slice(0, 8).join(", ")}${clash.length > 8 ? "…" : ""}` };
  }

  await db.transaction(async (t) => {
    await t
      .update(shopShippingZones)
      .set({ namePt, nameEn, countries, freeFromCents: free, active: form.get("active") === "on" })
      .where(eq(shopShippingZones.id, zone.id));
    await t.delete(shopShippingRates).where(eq(shopShippingRates.zoneId, zone.id));
    if (rates.length) await t.insert(shopShippingRates).values(rates.map((r) => ({ zoneId: zone.id, ...r })));
  });
  await audit(staff, "loja-portes", null, { zone: namePt, countries: countries.length, rates });
  revalidatePath("/backoffice/loja/envios");
  return { ok: "Guardado." };
}
