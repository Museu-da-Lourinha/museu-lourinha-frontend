import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLog, products, ticketTypes } from "@/lib/db/schema";
import {
  categoryId,
  createProduct,
  findProductByReference,
  listProducts,
  updateProduct,
  vendusConfig,
  type VendusConfig,
  type VendusProduct,
  type VendusProductInput,
} from "@/lib/vendus/client";
import { cents, merge, VENDUS_CATEGORY, vendusCatalogSync, type Snapshot } from "@/lib/vendus/sync";

/**
 * Bilhetes no Vendus (para se poderem vender no Vendus POS quando falha a internet).
 *
 * Cada tipo de bilhete é um serviço na categoria "Bilhetes", com a referência `bilhete-<id>`
 * (a mesma das faturas) e o nome "Visita · Bilhete". Sincroniza nos dois sentidos o nome, o
 * preço e o ativo (ver src/lib/vendus/sync.ts). Um serviço novo criado no Vendus nessa
 * categoria entra no site na visita cujo nome começa o título ("Museu · Adulto").
 * As quotas de sócio não entram aqui: geram-se só no backoffice.
 */

export const ticketRef = (id: string) => `bilhete-${id}`.slice(0, 30);
const euros = (c: number) => Math.round(c) / 100;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

type Visit = { slug: string; namePt: string };
type Ticket = typeof ticketTypes.$inferSelect;

const titleOf = (v: Visit, t: { namePt: string }) => `${v.namePt} · ${t.namePt}`.slice(0, 120);

export const ticketSyncEnabled = () => Boolean(vendusConfig()) && vendusCatalogSync();

type Ctx = { cfg: VendusConfig; categoryId: number; visits: Map<string, Visit> };

async function context(cfg: VendusConfig): Promise<Ctx> {
  const visits = await getDb().select({ slug: products.slug, namePt: products.namePt }).from(products);
  return { cfg, categoryId: await categoryId(cfg, VENDUS_CATEGORY.bilhetes), visits: new Map(visits.map((v) => [v.slug, v])) };
}

function taxFields(cfg: VendusConfig) {
  if (!cfg.tax) throw new Error("Falta o IVA dos bilhetes (VENDUS_TICKET_TAX).");
  return { tax_id: cfg.tax.id, ...(cfg.tax.exemption ? { tax_exemption: cfg.tax.exemption } : {}) };
}

async function reconcileTicket(ctx: Ctx, t: Ticket, vp: VendusProduct | null): Promise<VendusProduct> {
  const db = getDb();
  const visit = ctx.visits.get(t.productSlug)!;
  const ref = ticketRef(t.id);
  const site: Snapshot = { title: titleOf(visit, t), price: t.priceCents, on: t.active };

  if (!vp) {
    const created = await createProduct(ctx.cfg, {
      reference: ref,
      title: site.title,
      gross_price: euros(site.price),
      type_id: "S",
      ...taxFields(ctx.cfg),
      category_id: ctx.categoryId,
      stock_control: 0,
      status: site.on ? "on" : "off",
    });
    await db.update(ticketTypes).set({ vendusProductId: created.id, vendusSync: site, vendusError: null }).where(eq(ticketTypes.id, t.id));
    return created;
  }

  const base = t.vendusSync ?? undefined;
  const remote: Snapshot = { title: vp.title, price: cents(vp.gross_price), on: vp.status === "on" };
  const title = merge(site.title, base?.title, remote.title);
  const price = merge(site.price, base?.price, remote.price);
  const on = merge(site.on, base?.on, remote.on);
  const prefix = `${visit.namePt} · `;
  let name: string | null = null;
  if (title.from === "remote") {
    name = title.value.startsWith(prefix) ? title.value.slice(prefix.length).trim() : "";
    if (!name) Object.assign(title, { value: site.title, from: "site" });
  }

  const patch: Partial<VendusProductInput> = {};
  if (title.value !== remote.title) patch.title = title.value;
  if (price.value !== remote.price) patch.gross_price = euros(price.value);
  if (on.value !== remote.on) patch.status = on.value ? "on" : "off";
  if (vp.reference !== ref) patch.reference = ref;
  if (Number(vp.category_id) !== ctx.categoryId) patch.category_id = ctx.categoryId;
  if (vp.type_id && vp.type_id !== "S") patch.type_id = "S";
  if (Object.keys(patch).length) vp = { ...vp, ...(await updateProduct(ctx.cfg, vp.id, patch)), id: vp.id };

  const pulled: string[] = [];
  const values: Partial<typeof ticketTypes.$inferInsert> = {};
  if (title.from === "remote") {
    values.namePt = name!;
    pulled.push(`nome "${name}"`);
  }
  if (price.from === "remote") {
    values.priceCents = price.value;
    pulled.push(`preço ${euros(price.value).toFixed(2)} €`);
  }
  if (on.from === "remote") {
    values.active = on.value;
    pulled.push(on.value ? "ativado" : "desativado");
  }
  await db
    .update(ticketTypes)
    .set({ ...values, vendusProductId: vp.id, vendusSync: { title: title.value, price: price.value, on: on.value }, vendusError: null })
    .where(eq(ticketTypes.id, t.id));
  if (pulled.length) await db.insert(auditLog).values({ action: "vendus-alteracao", details: { ticketTypeId: t.id, title: title.value, pulled } });
  return vp;
}

/** Guardar um bilhete no backoffice: cria/atualiza o serviço no Vendus. Devolve o erro, se houver. */
export async function pushTicketToVendus(id: string): Promise<string | null> {
  const cfg = vendusConfig();
  if (!cfg || !ticketSyncEnabled()) return null;
  const db = getDb();
  const [t] = await db.select().from(ticketTypes).where(eq(ticketTypes.id, id));
  if (!t) return null;
  try {
    const ctx = await context(cfg);
    let vp: VendusProduct | null = null;
    if (t.vendusProductId) [vp] = await listProducts(cfg, { ids: [t.vendusProductId] });
    if (!vp) vp = await findProductByReference(cfg, ticketRef(t.id));
    await reconcileTicket(ctx, t, vp ?? null);
    return null;
  } catch (e) {
    await db.update(ticketTypes).set({ vendusError: errText(e) }).where(eq(ticketTypes.id, id));
    return errText(e);
  }
}

/** Bilhete apagado no backoffice: desliga-se no Vendus. Nunca lança. */
export async function retireTicketFromVendus(vendusProductId: number | null): Promise<void> {
  const cfg = vendusConfig();
  if (!cfg || !ticketSyncEnabled() || !vendusProductId) return;
  await updateProduct(cfg, vendusProductId, { status: "off" }).catch((e) => console.error("[bilheteira] Vendus: desligar bilhete", errText(e)));
}

/** Serviço criado no Vendus na categoria "Bilhetes": entra na visita indicada no título. */
async function importTicket(ctx: Ctx, vp: VendusProduct): Promise<string | null> {
  const visit = [...ctx.visits.values()]
    .filter((v) => vp.title.startsWith(`${v.namePt} · `))
    .sort((a, b) => b.namePt.length - a.namePt.length)[0];
  const name = visit ? vp.title.slice(visit.namePt.length + 3).trim() : "";
  if (!visit || !name) {
    const example = [...ctx.visits.values()][0]?.namePt ?? "Visita";
    return `Bilhete "${vp.title}" no Vendus: não se sabe de que visita é. Mude o nome para «Visita · Bilhete», ex.: «${example} · Adulto».`;
  }
  const db = getDb();
  const id = `t${randomBytes(5).toString("hex")}`;
  const price = cents(vp.gross_price);
  const title = titleOf(visit, { namePt: name });
  await db.insert(ticketTypes).values({
    id,
    productSlug: visit.slug,
    namePt: name.slice(0, 80),
    priceCents: price,
    sort: 999,
    active: true,
    vendusProductId: vp.id,
    vendusSync: { title, price, on: true },
  });
  // A referência passa a ser a do site: as faturas encontram o bilhete por ela.
  await updateProduct(ctx.cfg, vp.id, { reference: ticketRef(id), ...(title !== vp.title ? { title } : {}), ...(vp.type_id !== "S" ? { type_id: "S" } : {}) });
  await db.insert(auditLog).values({ action: "vendus-importado", details: { ticketTypeId: id, productSlug: visit.slug, vendusId: vp.id, title: vp.title } });
  return null;
}

/** Sincronização completa dos bilhetes com a lista de produtos do Vendus. Nunca lança. */
export async function syncTicketCatalog(cfg: VendusConfig, all: VendusProduct[]): Promise<{ problems: string[]; changed: boolean }> {
  if (!ticketSyncEnabled()) return { problems: [], changed: false };
  const problems: string[] = [];
  let changed = false;
  const ctx = await context(cfg);
  const byId = new Map(all.map((p) => [Number(p.id), p]));
  const byRef = new Map(all.filter((p) => p.reference).map((p) => [p.reference, p]));
  const claimed = new Set<number>();
  const tickets = await getDb().select().from(ticketTypes);
  for (const t of tickets) {
    const vp = (t.vendusProductId && byId.get(t.vendusProductId)) || byRef.get(ticketRef(t.id)) || null;
    if (vp) claimed.add(Number(vp.id));
    const visit = ctx.visits.get(t.productSlug);
    if (!visit) continue;
    const s = t.vendusSync;
    const site = { title: titleOf(visit, t), price: t.priceCents, on: t.active };
    const same =
      vp &&
      s &&
      t.vendusProductId === Number(vp.id) &&
      vp.reference === ticketRef(t.id) &&
      Number(vp.category_id) === ctx.categoryId &&
      vp.title === s.title &&
      cents(vp.gross_price) === s.price &&
      (vp.status === "on") === s.on &&
      site.title === s.title &&
      site.price === s.price &&
      site.on === s.on;
    if (same) continue;
    // Um bilhete inativo que nunca foi ao Vendus não se cria lá.
    if (!vp && !t.active) continue;
    try {
      const r = await reconcileTicket(ctx, t, vp);
      claimed.add(Number(r.id));
      changed = true;
    } catch (e) {
      problems.push(`Bilhetes · ${site.title}: ${errText(e)}`);
      await getDb().update(ticketTypes).set({ vendusError: errText(e) }).where(eq(ticketTypes.id, t.id));
    }
  }
  for (const vp of all) {
    if (claimed.has(Number(vp.id)) || vp.status !== "on" || Number(vp.category_id) !== ctx.categoryId) continue;
    try {
      const problem = await importTicket(ctx, vp);
      if (problem) problems.push(problem);
      else changed = true;
    } catch (e) {
      problems.push(`Bilhetes · importar "${vp.title}": ${errText(e)}`);
    }
  }
  return { problems, changed };
}
