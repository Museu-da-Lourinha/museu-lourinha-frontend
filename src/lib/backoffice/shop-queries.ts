import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  shopCategories,
  shopCollections,
  shopProductCategories,
  shopProductCollections,
  shopProductImages,
  shopProducts,
  shopStockMovements,
  shopVariants,
  type ShopCategory,
} from "@/lib/db/schema";

/** Leituras do catálogo da loja para o backoffice (as páginas já verificam a sessão). */

export type CategoryNode = ShopCategory & { children: ShopCategory[] };

/** Árvore categoria › subcategorias, pela ordem do backoffice. */
export async function categoryTree(): Promise<CategoryNode[]> {
  const all = await getDb()
    .select()
    .from(shopCategories)
    .orderBy(asc(shopCategories.sort), asc(shopCategories.namePt));
  return all
    .filter((c) => !c.parentId)
    .map((c) => ({ ...c, children: all.filter((x) => x.parentId === c.id) }));
}

export async function allCollections() {
  return getDb()
    .select()
    .from(shopCollections)
    .orderBy(asc(shopCollections.sort), asc(shopCollections.namePt));
}

/** Stock total: o do produto ou, com variantes ativas, a soma das variantes. */
const stockExpr = sql<number>`coalesce((select sum(${shopVariants.stock})::int from ${shopVariants} where ${shopVariants.productId} = ${shopProducts.id} and ${shopVariants.active}), ${shopProducts.stock})`;
const variantsExpr = sql<number>`(select count(*)::int from ${shopVariants} where ${shopVariants.productId} = ${shopProducts.id})`;
const coverExpr = sql<
  string | null
>`(select ${shopProductImages.url} from ${shopProductImages} where ${shopProductImages.productId} = ${shopProducts.id} order by ${shopProductImages.sort} limit 1)`;

export type ProductRow = Awaited<ReturnType<typeof listProducts>>[number];

export async function listProducts(
  opts: { q?: string; cat?: string; status?: string } = {},
) {
  const db = getDb();
  const conds = [];
  if (opts.q) {
    const like = `%${opts.q}%`;
    conds.push(
      or(
        ilike(shopProducts.namePt, like),
        ilike(shopProducts.nameEn, like),
        ilike(shopProducts.sku, like),
        ilike(shopProducts.ean, like),
      ),
    );
  }
  if (opts.status === "draft" || opts.status === "published")
    conds.push(eq(shopProducts.status, opts.status));
  if (opts.cat) {
    // Categoria principal inclui as subcategorias.
    const ids = (
      await db
        .select({ id: shopCategories.id })
        .from(shopCategories)
        .where(
          or(
            eq(shopCategories.id, opts.cat),
            eq(shopCategories.parentId, opts.cat),
          ),
        )
    ).map((c) => c.id);
    if (!ids.length) return [];
    conds.push(
      inArray(
        shopProducts.id,
        db
          .select({ id: shopProductCategories.productId })
          .from(shopProductCategories)
          .where(inArray(shopProductCategories.categoryId, ids)),
      ),
    );
  }
  const rows = await db
    .select({
      p: shopProducts,
      stock: stockExpr,
      variants: variantsExpr,
      cover: coverExpr,
    })
    .from(shopProducts)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(shopProducts.updatedAt));
  const links = rows.length
    ? await db
        .select({
          productId: shopProductCategories.productId,
          name: shopCategories.namePt,
        })
        .from(shopProductCategories)
        .innerJoin(
          shopCategories,
          eq(shopCategories.id, shopProductCategories.categoryId),
        )
        .where(
          inArray(
            shopProductCategories.productId,
            rows.map((r) => r.p.id),
          ),
        )
    : [];
  return rows.map((r) => ({
    ...r,
    cats: links.filter((l) => l.productId === r.p.id).map((l) => l.name),
  }));
}

export async function getProductFull(id: string) {
  const db = getDb();
  const [p] = await db
    .select()
    .from(shopProducts)
    .where(eq(shopProducts.id, id));
  if (!p) return null;
  const [images, variants, cats, colls, moves] = await Promise.all([
    db
      .select()
      .from(shopProductImages)
      .where(eq(shopProductImages.productId, id))
      .orderBy(asc(shopProductImages.sort)),
    db
      .select()
      .from(shopVariants)
      .where(eq(shopVariants.productId, id))
      .orderBy(asc(shopVariants.sort)),
    db
      .select({ id: shopProductCategories.categoryId })
      .from(shopProductCategories)
      .where(eq(shopProductCategories.productId, id)),
    db
      .select({ id: shopProductCollections.collectionId })
      .from(shopProductCollections)
      .where(eq(shopProductCollections.productId, id)),
    stockHistory({ productId: id, limit: 20 }),
  ]);
  return {
    p,
    images,
    variants,
    catIds: cats.map((c) => c.id),
    collIds: colls.map((c) => c.id),
    moves,
  };
}

export async function stockHistory(
  opts: { productId?: string; limit?: number } = {},
) {
  return getDb()
    .select({
      m: shopStockMovements,
      product: shopProducts.namePt,
      variant: shopVariants.namePt,
    })
    .from(shopStockMovements)
    .innerJoin(shopProducts, eq(shopProducts.id, shopStockMovements.productId))
    .leftJoin(shopVariants, eq(shopVariants.id, shopStockMovements.variantId))
    .where(
      opts.productId
        ? eq(shopStockMovements.productId, opts.productId)
        : undefined,
    )
    .orderBy(desc(shopStockMovements.createdAt))
    .limit(opts.limit ?? 50);
}

/** Uma linha por produto sem variantes e por variante (para a página Stock). */
export async function stockRows() {
  const db = getDb();
  const products = await db
    .select({
      id: shopProducts.id,
      name: shopProducts.namePt,
      status: shopProducts.status,
      sku: shopProducts.sku,
      stock: shopProducts.stock,
    })
    .from(shopProducts)
    .orderBy(asc(shopProducts.namePt));
  const variants = await db
    .select()
    .from(shopVariants)
    .orderBy(asc(shopVariants.sort));
  type Row = {
    key: string;
    productId: string;
    variantId: string | null;
    name: string;
    variant: string | null;
    sku: string | null;
    status: string;
    active: boolean;
    stock: number;
  };
  return products.flatMap((p): Row[] => {
    const vs = variants.filter((v) => v.productId === p.id);
    if (!vs.length)
      return [
        {
          key: p.id,
          productId: p.id,
          variantId: null,
          name: p.name,
          variant: null,
          sku: p.sku,
          status: p.status,
          active: true,
          stock: p.stock,
        },
      ];
    return vs.map((v) => ({
      key: v.id,
      productId: p.id,
      variantId: v.id,
      name: p.name,
      variant: v.namePt,
      sku: v.sku ?? p.sku,
      status: p.status,
      active: v.active,
      stock: v.stock,
    }));
  });
}

export async function collectionProducts(collectionId: string) {
  return getDb()
    .select({
      id: shopProducts.id,
      name: shopProducts.namePt,
      status: shopProducts.status,
      cover: coverExpr,
    })
    .from(shopProductCollections)
    .innerJoin(
      shopProducts,
      eq(shopProducts.id, shopProductCollections.productId),
    )
    .where(eq(shopProductCollections.collectionId, collectionId))
    .orderBy(asc(shopProductCollections.sort));
}

/** Contagens para as listas (produtos por categoria / coleção). */
export async function catalogCounts() {
  const db = getDb();
  const [byCat, byColl] = await Promise.all([
    db
      .select({
        id: shopProductCategories.categoryId,
        n: sql<number>`count(*)::int`,
      })
      .from(shopProductCategories)
      .groupBy(shopProductCategories.categoryId),
    db
      .select({
        id: shopProductCollections.collectionId,
        n: sql<number>`count(*)::int`,
      })
      .from(shopProductCollections)
      .groupBy(shopProductCollections.collectionId),
  ]);
  return {
    byCat: new Map(byCat.map((r) => [r.id, r.n])),
    byColl: new Map(byColl.map((r) => [r.id, r.n])),
  };
}
