import { revalidateTag } from "next/cache";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { shopProducts, shopSettings, shopStockMovements, shopVariants } from "@/lib/db/schema";
import {
  createProduct,
  findProductByReference,
  listProducts,
  moveProductStock,
  productStock,
  taxForRate,
  updateProduct,
  vendusConfig,
  VendusError,
  type VendusConfig,
  type VendusProduct,
  type VendusProductInput,
} from "@/lib/vendus/client";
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

export const vendusStockEnabled = () => Boolean(vendusConfig()) && process.env.VENDUS_STOCK !== "off";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Um artigo vendável: produto sem variantes ou variante. */
type Unit = {
  productId: string;
  variantId: string | null;
  ref: string;
  title: string;
  priceCents: number;
  vatRate: number;
  on: boolean;
  vendusProductId: number | null;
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
    if (!pv.length) {
      out.push({
        productId: p.id,
        variantId: null,
        ref: vendusRef(p.sku, p.id),
        title: p.namePt,
        priceCents: p.priceCents,
        vatRate: p.vatRate,
        on: p.status === "published",
        vendusProductId: p.vendusProductId,
        stock: p.stock,
      });
      continue;
    }
    for (const v of pv)
      out.push({
        productId: p.id,
        variantId: v.id,
        ref: vendusRef(v.sku, v.id),
        title: `${p.namePt} · ${v.namePt}`,
        priceCents: v.priceCents ?? p.priceCents,
        vatRate: p.vatRate,
        on: p.status === "published" && v.active,
        vendusProductId: v.vendusProductId,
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

function productInput(u: Unit): VendusProductInput {
  const tax = taxForRate(u.vatRate);
  return {
    reference: u.ref,
    title: u.title.slice(0, 120),
    gross_price: euros(u.priceCents),
    type_id: "P",
    tax_id: tax.id,
    ...(tax.exemption ? { tax_exemption: tax.exemption } : {}),
    stock_control: 1,
    stock_type: "M",
    status: u.on ? "on" : "off",
  };
}

async function setUnit(t: Tx | Db, u: { productId: string; variantId: string | null }, values: Partial<typeof shopProducts.$inferInsert>) {
  if (u.variantId) await t.update(shopVariants).set(values).where(eq(shopVariants.id, u.variantId));
  else await t.update(shopProducts).set(values).where(eq(shopProducts.id, u.productId));
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

/**
 * Cria ou atualiza no Vendus os artigos de um produto (nome, referência, preço, IVA, ativo).
 * Na primeira ligação de um artigo sem controlo de stock no Vendus, o stock do Vendus passa a
 * ser o do site (o físico: disponível + preso). Depois disso o stock só se lê do Vendus.
 * Nunca lança: os erros ficam em `vendus_error` (mostrados no backoffice).
 */
export async function pushProductToVendus(productId: string): Promise<{ errors: string[] }> {
  const cfg = vendusConfig();
  if (!cfg || !vendusStockEnabled()) return { errors: [] };
  const db = getDb();
  const units = await loadUnits([productId]);
  const errors: string[] = [];
  const held = await heldByUnit(db, new Date());
  for (const u of units) {
    try {
      const input = productInput(u);
      let vp: VendusProduct | null = null;
      let firstLink = false;
      if (u.vendusProductId) {
        try {
          vp = await updateProduct(cfg, u.vendusProductId, input);
        } catch (e) {
          if (!(e instanceof VendusError && e.status === 404)) throw e;
        }
      }
      if (!vp) {
        const found = await findProductByReference(cfg, u.ref);
        if (found) {
          firstLink = !found.stock_control;
          vp = await updateProduct(cfg, found.id, input);
          vp = { ...vp, id: vp?.id ?? found.id };
        } else {
          vp = await createProduct(cfg, input);
          firstLink = true;
        }
      }
      if (firstLink) {
        const physical = Math.max(0, u.stock + (held.get(unitKey(u)) ?? 0));
        await moveProductStock(cfg, {
          productId: vp.id,
          type: "reset",
          amount: physical,
          storeId: cfg.storeId,
          note: "Stock inicial vindo do site do Museu",
        });
      }
      await setUnit(db, u, { vendusProductId: vp.id, vendusError: null });
    } catch (e) {
      const msg = errText(e);
      errors.push(`${u.title}: ${msg}`);
      await setUnit(db, u, { vendusError: msg });
    }
  }
  await syncStockFromVendus({ productIds: [productId] }).catch(() => {});
  return { errors };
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
  const units = await loadUnits(opts.productIds);
  if (!units.length) return result;

  const readAt = new Date();
  const remote = await fetchRemote(cfg, units, Boolean(opts.productIds));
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
  if (result.changed.length)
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
  return { byId, byRef };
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
