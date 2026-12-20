"use server";

import { and, count, eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePerm } from "@/lib/auth/session";
import { imageFromForm } from "./image-field";
import { getDb } from "@/lib/db";
import { auditLog, closures, orderLines, products, ticketTypes } from "@/lib/db/schema";
import { pushTicketToVendus, retireTicketFromVendus } from "@/lib/bilheteira/vendus-tickets.server";

/** Edição do catálogo e das datas fechadas (só Administração). */

export type FormState = { error?: string; ok?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Parágrafos separados por linha em branco (PT e EN alinhados pela ordem). */
function paragraphs(f: FormData, k: string): { pt: string; en?: string }[] {
  const split = (s: string) => s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const pt = split(str(f, `${k}_pt`));
  const en = split(str(f, `${k}_en`));
  return pt.map((p, i) => (en[i] ? { pt: p, en: en[i] } : { pt: p }));
}

/** Uma linha por item. */
function lines(f: FormData, k: string): { pt: string; en?: string }[] {
  const split = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const pt = split(str(f, `${k}_pt`));
  const en = split(str(f, `${k}_en`));
  return pt.map((p, i) => (en[i] ? { pt: p, en: en[i] } : { pt: p }));
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseSessions(raw: string): { start: string; end?: string }[] | null {
  const out: { start: string; end?: string }[] = [];
  for (const line of raw.split("\n").map((x) => x.trim()).filter(Boolean)) {
    const [a, b] = line.split(/\s*[-–]\s*/);
    if (!HHMM.test(a) || (b && !HHMM.test(b)) || (b && b <= a)) return null;
    out.push(b ? { start: a, end: b } : { start: a });
  }
  return out.length ? out.sort((x, y) => x.start.localeCompare(y.start)) : null;
}

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const intOrNull = (v: string) => (v === "" ? null : Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : NaN);

export async function saveProduct(slug: string | null, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("bilheteira.catalogo");
  const namePt = str(f, "namePt");
  if (!namePt) return { error: "O nome em português é obrigatório." };
  const sessions = parseSessions(str(f, "sessions"));
  if (!sessions) return { error: "Horários inválidos: um por linha, 10:00 ou 10:00-13:00." };
  const weekdays = f.getAll("wd").map(Number).filter((d) => d >= 0 && d <= 6);
  if (!weekdays.length) return { error: "Escolha pelo menos um dia da semana." };
  const capacity = intOrNull(str(f, "capacity"));
  const leadDays = intOrNull(str(f, "leadDays")) ?? 0;
  if (Number.isNaN(capacity) || Number.isNaN(leadDays)) return { error: "Lotação e antecedência têm de ser números inteiros." };
  const dMin = intOrNull(str(f, "durMin"));
  const dMax = intOrNull(str(f, "durMax"));
  const unit = z.enum(["min", "h", "d"]).safeParse(str(f, "durUnit"));
  const duration = dMin && unit.success ? { min: dMin, max: dMax && dMax >= dMin ? dMax : dMin, unit: unit.data } : null;
  const img = await imageFromForm(f, "image", { folder: "visitas", title: namePt, maxSize: 1600 });
  if ("error" in img) return { error: img.error };
  const image = img.image ?? "/img/bilheteira/visita-simples.jpg";

  const values = {
    group: str(f, "group") === "escolas" ? ("escolas" as const) : ("publico" as const),
    active: f.get("active") === "on",
    namePt,
    nameEn: str(f, "nameEn") || null,
    image,
    description: paragraphs(f, "description"),
    details: paragraphs(f, "details"),
    info: paragraphs(f, "info"),
    bring: paragraphs(f, "bring"),
    highlights: lines(f, "highlights"),
    duration,
    weekdays: [...new Set(weekdays)].sort(),
    sessions,
    capacity: capacity as number | null,
    leadDays: leadDays as number,
  };

  const db = getDb();
  let target = slug;
  if (slug) {
    await db.update(products).set(values).where(eq(products.slug, slug));
  } else {
    let s = slugify(namePt) || `visita-${randomBytes(3).toString("hex")}`;
    const [exists] = await db.select({ slug: products.slug }).from(products).where(eq(products.slug, s));
    if (exists) s = `${s}-${randomBytes(2).toString("hex")}`;
    // Novas visitas vão para o fim da lista.
    await db.insert(products).values({ slug: s, sort: 999, ...values });
    target = s;
  }
  await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: slug ? "product-update" : "product-create", details: { slug: target } });
  revalidatePath("/backoffice/bilheteira/catalogo");
  if (!slug) redirect(`/backoffice/bilheteira/catalogo/${target}`);
  return { ok: "Guardado. As alterações já estão no site." };
}

export async function saveTicket(productSlug: string, id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("bilheteira.catalogo");
  const namePt = str(f, "namePt");
  const price = Number(str(f, "price").replace(",", "."));
  const minQty = Number(str(f, "minQty") || 1);
  const maxQty = Number(str(f, "maxQty") || 20);
  const seats = Number(str(f, "seats") || 1);
  if (!namePt) return { error: "Nome obrigatório." };
  if (!Number.isFinite(price) || price < 0) return { error: "Preço inválido." };
  if (![minQty, maxQty, seats].every((n) => Number.isInteger(n) && n >= 1) || maxQty < minQty)
    return { error: "Mínimo, máximo e pessoas: inteiros ≥ 1, máximo ≥ mínimo." };
  // Escolha automática: pacote (quantidades por bilhete individual) ou preço de grupo.
  const covers: Record<string, number> = {};
  for (const [k, v] of f.entries())
    if (k.startsWith("cover_") && id !== k.slice(6)) {
      const n = Number(v);
      if (Number.isInteger(n) && n > 0) covers[k.slice(6)] = Math.min(n, 20);
    }
  const groupOf = f.get("isGroup") === "on" ? f.getAll("groupOf").map(String).filter((x) => x && x !== id) : [];
  if (Object.keys(covers).length && groupOf.length) return { error: "Um bilhete é pacote ou preço de grupo, não as duas coisas." };
  if (f.get("isGroup") === "on" && !groupOf.length) return { error: "Escolha a que bilhetes se aplica o preço de grupo." };
  const values = {
    namePt,
    nameEn: str(f, "nameEn") || null,
    notePt: str(f, "notePt") || null,
    noteEn: str(f, "noteEn") || null,
    priceCents: Math.round(price * 100),
    minQty,
    maxQty,
    seats,
    sort: Number(str(f, "sort")) || 0,
    active: f.get("active") === "on",
    requiresId: f.get("requiresId") === "on",
    covers: Object.keys(covers).length ? covers : null,
    groupOf: groupOf.length ? groupOf : null,
  };
  const db = getDb();
  const ticketId = id ?? `t${randomBytes(5).toString("hex")}`;
  if (id) await db.update(ticketTypes).set(values).where(and(eq(ticketTypes.id, id), eq(ticketTypes.productSlug, productSlug)));
  else await db.insert(ticketTypes).values({ id: ticketId, productSlug, ...values });
  await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: id ? "ticket-update" : "ticket-create", details: { productSlug, id, ...values } });
  const vendusError = await pushTicketToVendus(ticketId);
  revalidatePath(`/backoffice/bilheteira/catalogo/${productSlug}`);
  const saved = id ? "Bilhete guardado." : "Bilhete criado.";
  return vendusError ? { error: `${saved} Mas o Vendus não aceitou: ${vendusError}` } : { ok: saved };
}

/** Apaga um tipo de bilhete sem vendas; com vendas só se pode desativar. */
export async function deleteTicket(productSlug: string, id: string) {
  const staff = await requirePerm("bilheteira.catalogo");
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(orderLines).where(eq(orderLines.ticketTypeId, id));
  if (n > 0) {
    await db.update(ticketTypes).set({ active: false }).where(eq(ticketTypes.id, id));
    await pushTicketToVendus(id);
  } else {
    const [gone] = await db.delete(ticketTypes).where(eq(ticketTypes.id, id)).returning({ vendusProductId: ticketTypes.vendusProductId });
    await retireTicketFromVendus(gone?.vendusProductId ?? null);
  }
  await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: n > 0 ? "ticket-deactivate" : "ticket-delete", details: { productSlug, id } });
  revalidatePath(`/backoffice/bilheteira/catalogo/${productSlug}`);
}

export async function addClosure(_: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("bilheteira.fechos");
  const from = str(f, "from");
  const to = str(f, "to") || from;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return { error: "Datas inválidas." };
  const productSlug = str(f, "product") || null;
  const sessionStart = str(f, "session") || null;
  if (sessionStart && !HHMM.test(sessionStart)) return { error: "Hora inválida (ex.: 10:00)." };
  const reason = str(f, "reason").slice(0, 200) || null;
  const rows: { date: string; productSlug: string | null; sessionStart: string | null; reason: string | null }[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    rows.push({ date: d.toISOString().slice(0, 10), productSlug, sessionStart, reason });
    if (rows.length > 366) return { error: "No máximo um ano de cada vez." };
  }
  await getDb().insert(closures).values(rows);
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "closure-add", details: { from, to, productSlug, sessionStart, reason } });
  revalidatePath("/backoffice/bilheteira/fechos");
  return { ok: rows.length === 1 ? "Data fechada." : `${rows.length} dias fechados.` };
}

export async function deleteClosure(id: string) {
  const staff = await requirePerm("bilheteira.fechos");
  await getDb().delete(closures).where(eq(closures.id, id));
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "closure-delete", details: { id } });
  revalidatePath("/backoffice/bilheteira/fechos");
}
