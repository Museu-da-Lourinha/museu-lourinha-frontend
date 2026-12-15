import { revalidateTag } from "next/cache";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLog, shopProducts, shopSettings, shopStockMovements, shopVariants } from "@/lib/db/schema";
import {
  categoryId,
  createProduct,
  findProductByReference,
  listProducts,
  moveProductStock,
  productStock,
  rateForTax,
  taxForRate,
  updateProduct,
  vendusConfig,
  type VendusConfig,
  type VendusProduct,
  type VendusProductInput,
} from "@/lib/vendus/client";
import { cents, merge, VENDUS_CATEGORY, vendusCatalogSync, vendusSyncHere, type Snapshot } from "@/lib/vendus/sync";
import { syncTicketCatalog } from "@/lib/bilheteira/vendus-tickets.server";
import { vendusRef } from "./catalog";

/**
 * Stock da loja com o Vendus como fonte (o Museu também vende no Vendus POS).
 *
 * - Os produtos criam-se e editam-se no backoffice do site; cada artigo vendável (produto sem
 *   variantes, ou variante) tem um produto no Vendus com a mesma referência (`vendusRef`),
 *   com controlo de stock. Guardar no backoffice cria/atualiza o produto no Vendus.
 * - O stock conta-se e acerta-se no Vendus (ou pelo backoffice, que manda o movimento ao Vendus).
 * - As faturas do site (loja online e caixa da receção) tiram o stock no Vendus.
 * - O site lê o stock do Vendus e guarda em `stock` o que está disponível para vender:
 *     stock no Vendus − o que o site tem "preso" e o Vendus ainda não descontou
 *   (encomendas online por pagar, e vendas pagas cuja fatura ainda não saiu).
 * - O Vendus não avisa quando o stock muda: o site sincroniza no checkout (só os artigos do
 *   carrinho), na loja e na caixa (se a última sincronização tiver mais de alguns minutos),
 *   no cron diário e pelo botão "Sincronizar agora".
 *
 * Sem Vendus configurado (ou com VENDUS_STOCK=off) o site gere o seu stock como antes.
 */

export const vendusStockEnabled = () => Boolean(vendusConfig()) && process.env.VENDUS_STOCK !== "off" && vendusSyncHere();

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Um artigo vendável: produto sem variantes ou variante. */
type Unit = {
  productId: string;
  variantId: string | null;
  ref: string;
  title: string;
  /** Nome do produto (as variantes chamam-se "Produto · Variante" no Vendus). */
  productName: string;
  variantName: string | null;
  priceCents: number;
  productPriceCents: number;
  vatRate: number;
  published: boolean;
  /** Variante ativa (sem variantes: sempre true). */
  active: boolean;
  vendusProductId: number | null;
  sync: Snapshot | null;
  stock: number;
};
const unitKey = (u: { productId: string; variantId: string | null }) => u.variantId ?? u.productId;

async function loadUnits(productIds?: string[]): Promise<Unit[]> {
  const db = getDb();
  const prods = await db
    .select()
    .from(shopProducts)
    .where(productIds ? inArray(shopProducts.id, productIds.length ? productIds : ["00000000-0000-0000-0000-000000000000"]) : undefined);
  if (!prods.length) return [];
  const vars = await db
    .select()
    .from(shopVariants)
    .where(inArray(shopVariants.productId, prods.map((p) => p.id)));
  const out: Unit[] = [];
  for (const p of prods) {
    const pv = vars.filter((v) => v.productId === p.id);
    const common = { productId: p.id, productName: p.namePt, productPriceCents: p.priceCents, vatRate: p.vatRate, published: p.status === "published" };
    if (!pv.length) {
      out.push({
        ...common,
        variantId: null,
        variantName: null,
        ref: vendusRef(p.sku, p.id),
        title: p.namePt,
        priceCents: p.priceCents,
        active: true,
        vendusProductId: p.vendusProductId,
        sync: p.vendusSync ?? null,
        stock: p.stock,
      });
      continue;
    }
    for (const v of pv)
      out.push({
        ...common,
        variantId: v.id,
        variantName: v.namePt,
        ref: vendusRef(v.sku, v.id),
        title: `${p.namePt} · ${v.namePt}`,
        priceCents: v.priceCents ?? p.priceCents,
        active: v.active,
        vendusProductId: v.vendusProductId,
        sync: v.vendusSync ?? null,
        stock: v.stock,
      });
  }
  return out;
}

/**
 * Quanto de cada artigo o site tem "preso" sem o Vendus o ter descontado ainda: encomendas
 * online por pagar, e vendas pagas (online ou na caixa) cuja fatura não tinha saído quando o
 * stock do Vendus foi lido (`readAt`). As faturas que falham há mais de 7 dias deixam de contar
 * (a tarefa agendada também desiste delas).
 */
async function heldByUnit(t: Tx | Db, readAtDate: Date): Promise<Map<string, number>> {
  const readAt = readAtDate.toISOString();
  const rows = await t.execute<{ unit: string; qty: number }>(sql`
    select unit, sum(qty)::int as qty from (
      select coalesce(l.variant_id::text, l.product_id::text) as unit, l.qty
        from shop_order_lines l join shop_orders o on o.id = l.order_id
       where l.product_id is not null
         and (o.status = 'pending'
              or (o.status = 'paid' and o.invoiced_at > ${readAt}::timestamptz)
              or (o.status = 'paid' and o.invoiced_at is null and o.created_at > now() - interval '7 days'))
      union all
      select coalesce(pl.variant_id::text, pl.ref_id::text) as unit, pl.qty - pl.refunded_qty as qty
        from pos_sale_lines pl join pos_sales s on s.id = pl.sale_id
       where pl.kind = 'loja' and s.status = 'paga' and s.total_cents > 0
         and (s.invoiced_at > ${readAt}::timestamptz
              or (s.invoiced_at is null and s.created_at > now() - interval '7 days'))
    ) x group by unit`);
  return new Map([...rows].map((r) => [r.unit, Number(r.qty) || 0]));
}

const euros = (cents: number) => Math.round(cents) / 100;

/**
 * "Ativo" do lado do site, para o Vendus: uma variante desativada desliga-se no Vendus. Um
 * produto sem variantes não se desliga por estar em rascunho (rascunho = não se vende online,
 * mas pode vender-se no POS); publicá-lo volta a ligá-lo no Vendus.
 */
const siteOn = (u: Unit) => (u.variantId ? u.active : u.published || (u.sync?.on ?? true));

function siteSnapshot(u: Unit): Snapshot {
  return { title: u.title.slice(0, 120), price: u.priceCents, vat: u.vatRate, on: siteOn(u) };
}

function vatFields(rate: number) {
  const tax = taxForRate(rate);
  return { tax_id: tax.id, ...(tax.exemption ? { tax_exemption: tax.exemption } : {}) };
}

async function setUnit(t: Tx | Db, u: { productId: string; variantId: string | null }, values: Partial<typeof shopVariants.$inferInsert>) {
  if (u.variantId) await t.update(shopVariants).set(values).where(eq(shopVariants.id, u.variantId));
  // Sem variantes só chegam aqui os campos do Vendus (comuns às duas tabelas).
  else await t.update(shopProducts).set(values as Partial<typeof shopProducts.$inferInsert>).where(eq(shopProducts.id, u.productId));
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

type Ctx = { cfg: VendusConfig; categoryId: number; held: Map<string, number>; twoWay: boolean };

/**
 * Acerta um artigo com o seu produto no Vendus (`vp`; sem ele, cria-o). Campo a campo: o lado
 * que mudou desde a última sincronização ganha (ver src/lib/vendus/sync.ts). Devolve o que veio
 * do Vendus para o site (para o histórico). Lança se o Vendus falhar.
 */
async function reconcileUnit(ctx: Ctx, u: Unit, vp: VendusProduct | null): Promise<{ pulled: string[]; vp: VendusProduct }> {
  const { cfg } = ctx;
  const site = siteSnapshot(u);
  const db = getDb();

  if (!vp) {
    const created = await createProduct(cfg, {
      reference: u.ref,
      title: site.title,
      gross_price: euros(site.price),
      type_id: "P",
      ...vatFields(site.vat!),
      category_id: ctx.categoryId,
      stock_control: 1,
      stock_type: "M",
      status: site.on ? "on" : "off",
    });
    await resetVendusStock(ctx, u, created.id);
    await setUnit(db, u, { vendusProductId: created.id, vendusSync: site, vendusError: null });
    return { pulled: [], vp: created };
  }

  const base = ctx.twoWay ? (u.sync ?? undefined) : undefined;
  const remote: Snapshot = { title: vp.title, price: cents(vp.gross_price), vat: rateForTax(vp.tax_id) ?? site.vat, on: vp.status === "on" };
  const title = merge(site.title, base?.title, remote.title);
  const price = merge(site.price, base?.price, remote.price);
  const vat = merge(site.vat, base?.vat, remote.vat);
  const on = merge(site.on, base?.on, remote.on);

  // Nome de uma variante: só se aceita do Vendus se mantiver "Produto · …".
  const prefix = `${u.productName} · `;
  let variantName: string | null = null;
  if (title.from === "remote" && u.variantId) {
    variantName = title.value.startsWith(prefix) ? title.value.slice(prefix.length).trim() : "";
    if (!variantName) Object.assign(title, { value: site.title, from: "site" });
  }

  // Do site para o Vendus.
  const patch: Partial<VendusProductInput> = {};
  if (title.value !== remote.title) patch.title = title.value;
  if (price.value !== remote.price) patch.gross_price = euros(price.value);
  if (vat.value !== remote.vat) Object.assign(patch, vatFields(vat.value!));
  if (on.value !== remote.on) patch.status = on.value ? "on" : "off";
  if (vp.reference !== u.ref) patch.reference = u.ref;
  if (Number(vp.category_id) !== ctx.categoryId) patch.category_id = ctx.categoryId;
  if (vp.type_id && vp.type_id !== "P") patch.type_id = "P";
  const firstLink = !vp.stock_control;
  if (firstLink) Object.assign(patch, { stock_control: 1, stock_type: "M" });
  if (Object.keys(patch).length) vp = { ...vp, ...(await updateProduct(cfg, vp.id, patch)), id: vp.id };
  if (firstLink) await resetVendusStock(ctx, u, vp.id);

  // Do Vendus para o site.
  const pulled: string[] = [];
  const prod: Partial<typeof shopProducts.$inferInsert> = {};
  const unit: Partial<typeof shopVariants.$inferInsert> = {};
  if (title.from === "remote") {
    if (u.variantId) unit.namePt = variantName!;
    else prod.namePt = title.value;
    pulled.push(`nome "${title.value}"`);
  }
  if (price.from === "remote") {
    if (u.variantId) unit.priceCents = price.value === u.productPriceCents ? null : price.value;
    else prod.priceCents = price.value;
    pulled.push(`preço ${euros(price.value).toFixed(2)} €`);
  }
  if (vat.from === "remote") {
    prod.vatRate = vat.value;
    pulled.push(`IVA ${vat.value}%`);
  }
  if (on.from === "remote") {
    if (u.variantId) unit.active = on.value;
    else if (!on.value && u.published) prod.status = "draft";
    pulled.push(on.value ? "ativado" : u.variantId ? "desativado" : "desativado (passa a rascunho)");
  }
  if (Object.keys(prod).length) await db.update(shopProducts).set(prod).where(eq(shopProducts.id, u.productId));
  const snapshot: Snapshot = { title: title.value, price: price.value, vat: vat.value, on: on.value };
  await setUnit(db, u, { ...unit, vendusProductId: vp.id, vendusSync: snapshot, vendusError: null });
  if (pulled.length)
    await db.insert(auditLog).values({
      action: "vendus-alteracao",
      details: { productId: u.productId, variantId: u.variantId, title: title.value, pulled },
    });
  return { pulled, vp };
}

/** Primeira ligação: o stock do Vendus passa a ser o do site (o físico: disponível + preso). */
async function resetVendusStock(ctx: Ctx, u: Unit, vendusId: number) {
  const physical = Math.max(0, u.stock + (ctx.held.get(unitKey(u)) ?? 0));
  await moveProductStock(ctx.cfg, { productId: vendusId, type: "reset", amount: physical, storeId: ctx.cfg.storeId, note: "Stock inicial vindo do site do Museu" });
}

async function context(cfg: VendusConfig): Promise<Ctx> {
  return { cfg, categoryId: await categoryId(cfg, VENDUS_CATEGORY.loja), held: await heldByUnit(getDb(), new Date()), twoWay: vendusCatalogSync() };
}

/**
 * Guardar no backoffice: acerta no Vendus os artigos do produto (cria os que faltam). Com a
 * sincronização nos dois sentidos, as alterações feitas entretanto no Vendus a campos que não
 * se mexeram no site também entram. Nunca lança: os erros ficam em `vendus_error`.
 */
export async function pushProductToVendus(productId: string): Promise<{ errors: string[] }> {
  const cfg = vendusConfig();
  if (!cfg || !vendusStockEnabled()) return { errors: [] };
  const db = getDb();
  const units = await loadUnits([productId]);
  const errors: string[] = [];
  let ctx: Ctx;
  try {
    ctx = await context(cfg);
  } catch (e) {
    return { errors: [errText(e)] };
  }
  for (const u of units) {
    try {
      let vp: VendusProduct | null = null;
      if (u.vendusProductId) [vp] = await listProducts(cfg, { ids: [u.vendusProductId] });
      if (!vp) vp = await findProductByReference(cfg, u.ref);
      await reconcileUnit(ctx, u, vp ?? null);
    } catch (e) {
      const msg = errText(e);
      errors.push(`${u.title}: ${msg}`);
      await setUnit(db, u, { vendusError: msg });
    }
  }
  await syncStockFromVendus({ productIds: [productId] }).catch(() => {});
  return { errors };
}

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "produto";

/** Produto criado no Vendus (categoria "Loja"): entra no backoffice como rascunho, já ligado. */
async function importFromVendus(ctx: Ctx, vp: VendusProduct): Promise<void> {
  const db = getDb();
  let slug = slugify(vp.title);
  const [taken] = await db.select({ id: shopProducts.id }).from(shopProducts).where(eq(shopProducts.slug, slug));
  if (taken) slug = `${slug}-${String(vp.id).slice(-5)}`;
  const vat = rateForTax(vp.tax_id) ?? 23;
  const price = cents(vp.gross_price);
  const sku = vp.reference?.trim().slice(0, 30) || null;
  const [p] = await db
    .insert(shopProducts)
    .values({
      slug,
      status: "draft",
      namePt: vp.title.slice(0, 120),
      priceCents: price,
      vatRate: vat,
      sku,
      stock: 0,
      vendusProductId: vp.id,
      vendusSync: { title: vp.title.slice(0, 120), price, vat, on: true },
    })
    .returning({ id: shopProducts.id });
  // Sem referência no Vendus, dá-se-lhe a do site (as faturas encontram o produto por ela).
  const patch: Partial<VendusProductInput> = {};
  if (!sku) patch.reference = vendusRef(null, p.id);
  if (!vp.stock_control) Object.assign(patch, { stock_control: 1, stock_type: "M" });
  if (vp.type_id && vp.type_id !== "P") patch.type_id = "P";
  if (Object.keys(patch).length) await updateProduct(ctx.cfg, vp.id, patch);
  await db.insert(auditLog).values({ action: "vendus-importado", details: { productId: p.id, vendusId: vp.id, title: vp.title } });
}

/**
 * Sincronização completa do catálogo da loja com a lista de produtos do Vendus: liga ou cria os
 * artigos do site que faltam, acerta nome/preço/IVA/ativo nos dois sentidos e importa os
 * produtos novos da categoria "Loja". Devolve os problemas (para o backoffice). Nunca lança.
 */
async function syncShopCatalog(cfg: VendusConfig, all: VendusProduct[]): Promise<{ problems: string[]; changed: boolean }> {
  const problems: string[] = [];
  let changed = false;
  const ctx = await context(cfg);
  const byId = new Map(all.map((p) => [Number(p.id), p]));
  const byRef = new Map(all.filter((p) => p.reference).map((p) => [p.reference, p]));
  const claimed = new Set<number>();
  for (const u of await loadUnits()) {
    const vp = (u.vendusProductId && byId.get(u.vendusProductId)) || byRef.get(u.ref) || null;
    if (vp) claimed.add(Number(vp.id));
    const remote = vp ? { title: vp.title, price: cents(vp.gross_price), on: vp.status === "on" } : null;
    const site = siteSnapshot(u);
    const same =
      vp &&
      u.vendusProductId === Number(vp.id) &&
      u.sync &&
      vp.stock_control &&
      vp.reference === u.ref &&
      Number(vp.category_id) === ctx.categoryId &&
      remote!.title === u.sync.title &&
      remote!.price === u.sync.price &&
      (rateForTax(vp.tax_id) ?? u.sync.vat) === u.sync.vat &&
      remote!.on === u.sync.on &&
      site.title === u.sync.title &&
      site.price === u.sync.price &&
      site.vat === u.sync.vat &&
      site.on === u.sync.on;
    if (same) continue;
    // Um rascunho que nunca foi ao Vendus (ex.: uma cópia) só se cria lá quando for guardado.
    if (!vp && !u.published) continue;
    try {
      const r = await reconcileUnit(ctx, u, vp);
      claimed.add(Number(r.vp.id));
      changed = true;
    } catch (e) {
      problems.push(`Loja · ${u.title}: ${errText(e)}`);
      await setUnit(getDb(), u, { vendusError: errText(e) });
    }
  }
  if (ctx.twoWay)
    for (const vp of all) {
      if (claimed.has(Number(vp.id)) || vp.status !== "on" || Number(vp.category_id) !== ctx.categoryId) continue;
      try {
        await importFromVendus(ctx, vp);
        changed = true;
      } catch (e) {
        problems.push(`Loja · importar "${vp.title}": ${errText(e)}`);
      }
    }
  return { problems, changed };
}

/** Desliga no Vendus os artigos de um produto (ao apagar no backoffice). Nunca lança. */
export async function retireFromVendus(units: { vendusProductId: number | null }[]): Promise<void> {
  const cfg = vendusConfig();
  if (!cfg || !vendusStockEnabled()) return;
  for (const u of units)
    if (u.vendusProductId) await updateProduct(cfg, u.vendusProductId, { status: "off" }).catch((e) => console.error("[loja] Vendus: desligar produto", errText(e)));
}

export type SyncResult = { updated: number; unmatched: number; changed: { productId: string; variantId: string | null; before: number; after: number }[] };

/**
 * Lê o stock do Vendus e atualiza o disponível no site. `productIds`: só esses produtos
 * (checkout, acertos); sem ele, todos. `movement`: motivo e autor dos movimentos que ficam no
 * histórico (por omissão "vendus"). Lança se o Vendus falhar.
 */
export async function syncStockFromVendus(
  opts: { productIds?: string[]; movement?: { reason: string; note?: string | null; userEmail?: string | null } } = {},
): Promise<SyncResult> {
  const cfg = vendusConfig();
  const result: SyncResult = { updated: 0, unmatched: 0, changed: [] };
  if (!cfg || !vendusStockEnabled()) return result;
  let units = await loadUnits(opts.productIds);
  if (!units.length && opts.productIds) return result;

  let readAt = new Date();
  let catalogChanged = false;
  let remote = await fetchRemote(cfg, units, Boolean(opts.productIds));
  if (!opts.productIds) {
    // Sincronização completa: primeiro o catálogo (loja e bilhetes), depois o stock.
    const shop = await syncShopCatalog(cfg, remote.all).catch((e) => ({ problems: [`Loja: ${errText(e)}`], changed: false }));
    const tickets = await syncTicketCatalog(cfg, remote.all).catch((e) => ({ problems: [`Bilhetes: ${errText(e)}`], changed: false }));
    await getDb()
      .update(shopSettings)
      .set({ vendusProblems: [...shop.problems, ...tickets.problems] })
      .where(eq(shopSettings.id, 1));
    catalogChanged = shop.changed;
    if (shop.changed) {
      units = await loadUnits();
      readAt = new Date();
      remote = await fetchRemote(cfg, units, false);
    }
  }
  const now = new Date();

  await getDb().transaction(async (t) => {
    // O mesmo trinco do checkout: nenhuma encomenda muda o stock a meio desta conta.
    await t.execute(sql`select pg_advisory_xact_lock(hashtext('loja-stock'))`);
    const held = await heldByUnit(t, readAt);
    for (const u of units) {
      const vp = (u.vendusProductId && remote.byId.get(u.vendusProductId)) || remote.byRef.get(u.ref);
      if (!vp || !vp.stock_control) {
        result.unmatched++;
        await setUnit(t, u, {
          vendusError: vp ? "No Vendus, este produto não tem controlo de stock. Guarde o produto no backoffice para o ligar." : "Não existe no Vendus. Guarde o produto no backoffice para o criar lá.",
        });
        continue;
      }
      const table = u.variantId ? shopVariants : shopProducts;
      const where = u.variantId ? eq(shopVariants.id, u.variantId) : eq(shopProducts.id, u.productId);
      const [cur] = await t.select({ stock: table.stock }).from(table).where(where).for("update");
      if (!cur) continue;
      const vStock = productStock(vp, cfg.storeId);
      const available = vStock - (held.get(unitKey(u)) ?? 0);
      await setUnit(t, u, { stock: available, vendusStock: vStock, vendusSyncedAt: now, vendusProductId: vp.id, vendusError: null });
      result.updated++;
      if (available !== cur.stock) {
        result.changed.push({ productId: u.productId, variantId: u.variantId, before: cur.stock, after: available });
        await t.insert(shopStockMovements).values({
          productId: u.productId,
          variantId: u.variantId,
          delta: available - cur.stock,
          after: available,
          reason: opts.movement?.reason ?? "vendus",
          note: opts.movement?.note ?? `Stock no Vendus: ${vStock}`,
          userEmail: opts.movement?.userEmail ?? null,
        });
      }
    }
    if (!opts.productIds) await t.update(shopSettings).set({ stockSyncedAt: now }).where(eq(shopSettings.id, 1));
  });
  if (result.changed.length || catalogChanged)
    try {
      // A loja tem o catálogo em cache (tag "shop"): o stock novo aparece logo.
      revalidateTag("shop", "max");
    } catch {
      /* fora de um pedido (ex.: script): a cache expira sozinha em 5 min */
    }
  return result;
}

async function fetchRemote(cfg: VendusConfig, units: Unit[], partial: boolean) {
  const byId = new Map<number, VendusProduct>();
  const byRef = new Map<string, VendusProduct>();
  const add = (p: VendusProduct) => {
    byId.set(Number(p.id), p);
    if (p.reference) byRef.set(p.reference, p);
  };
  if (partial) {
    const ids = units.map((u) => u.vendusProductId).filter((x): x is number => !!x);
    if (ids.length) (await listProducts(cfg, { ids })).forEach(add);
    // Artigos ainda sem ligação: procura pela referência.
    for (const u of units) if (!u.vendusProductId || !byId.has(u.vendusProductId)) {
      const p = await findProductByReference(cfg, u.ref);
      if (p) add(p);
    }
  } else (await listProducts(cfg)).forEach(add);
  return { byId, byRef, all: [...byId.values()] };
}

/**
 * Sincroniza tudo se a última sincronização tiver mais de `maxAgeMinutes`. Só um pedido de cada
 * vez faz o trabalho (marca a hora antes de começar). Nunca lança.
 */
export async function syncStockIfStale(maxAgeMinutes = 5): Promise<void> {
  // Durante o build (páginas estáticas) não se vai ao Vendus.
  if (!vendusStockEnabled() || process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const [claim] = await getDb()
      .update(shopSettings)
      .set({ stockSyncedAt: new Date() })
      .where(
        and(
          eq(shopSettings.id, 1),
          or(isNull(shopSettings.stockSyncedAt), lt(shopSettings.stockSyncedAt, sql`now() - make_interval(mins => ${maxAgeMinutes})`)),
        ),
      )
      .returning({ id: shopSettings.id });
    if (!claim) return;
    await syncStockFromVendus();
  } catch (e) {
    console.error("[loja] sincronizar stock com o Vendus", errText(e));
  }
}

/**
 * Acerto de stock feito no backoffice: manda o movimento ao Vendus e volta a ler o stock.
 * `acerto` = contagem física (fixa o valor no Vendus).
 */
export async function adjustVendusStock(
  u: { productId: string; variantId: string | null },
  op: { type: "add" | "remove" | "reset"; qty: number; reason: string; note: string | null; userEmail: string },
): Promise<{ error?: string; ok?: string }> {
  const cfg = vendusConfig();
  if (!cfg) return { error: "O Vendus não está configurado." };
  let [unit] = (await loadUnits([u.productId])).filter((x) => unitKey(x) === unitKey(u));
  if (!unit) return { error: "Produto não encontrado." };
  if (!unit.vendusProductId) {
    await pushProductToVendus(u.productId);
    [unit] = (await loadUnits([u.productId])).filter((x) => unitKey(x) === unitKey(u));
    if (!unit?.vendusProductId) return { error: "Este produto ainda não está ligado ao Vendus. Veja o erro na página do produto." };
  }
  try {
    await moveProductStock(cfg, { productId: unit.vendusProductId!, type: op.type, amount: op.qty, storeId: cfg.storeId, note: op.note ?? op.reason });
    const r = await syncStockFromVendus({ productIds: [u.productId], movement: { reason: op.reason, note: op.note, userEmail: op.userEmail } });
    const c = r.changed.find((x) => unitKey(x) === unitKey(u));
    return { ok: c ? `Stock no Vendus atualizado. Disponível: ${c.before} → ${c.after}.` : "Stock no Vendus atualizado (o disponível não mudou)." };
  } catch (e) {
    return { error: `O Vendus não aceitou o movimento: ${errText(e)}` };
  }
}

/** Devolução na caixa: o artigo volta ao stock do Vendus. Nunca lança. */
export async function returnToVendusStock(lines: { productId: string; variantId: string | null; qty: number }[], note: string): Promise<void> {
  const cfg = vendusConfig();
  if (!cfg || !vendusStockEnabled() || !lines.length) return;
  for (const l of lines) {
    const [unit] = (await loadUnits([l.productId])).filter((x) => unitKey(x) === unitKey(l));
    if (!unit?.vendusProductId) continue;
    await moveProductStock(cfg, { productId: unit.vendusProductId, type: "add", amount: l.qty, storeId: cfg.storeId, note }).catch((e) =>
      console.error("[loja] Vendus: devolução ao stock", errText(e)),
    );
  }
}
