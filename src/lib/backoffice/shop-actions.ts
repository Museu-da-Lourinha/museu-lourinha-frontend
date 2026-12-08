"use server";

import { and, eq, inArray, isNull, max, ne, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import {
  auditLog,
  shopCategories,
  shopCollections,
  shopProductCategories,
  shopProductCollections,
  shopProductImages,
  shopProducts,
  shopSettings,
  shopStockMovements,
  shopVariants,
  type ShopSpec,
} from "@/lib/db/schema";
import { UploadError, uploadImage } from "@/lib/media/storage";
import {
  isArea,
  parseEuro,
  slugify,
  STOCK_REASONS,
  VAT_RATES,
} from "@/lib/shop/catalog";
import { imageFromForm } from "./image-field";
import { saveOrder } from "./order";
import type { FormState } from "./catalog-actions";

/** Loja Online · catálogo (só Administração). Cada alteração fica no audit_log. */

const BO = "/backoffice/loja";
const str = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const orNull = (v: string) => v || null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

async function log(action: string, details: Record<string, unknown>) {
  const staff = await requireAdmin();
  await getDb()
    .insert(auditLog)
    .values({ userId: staff.id, userEmail: staff.email, action, details });
  return staff;
}

function refresh(...paths: string[]) {
  updateTag("shop");
  updateTag("search");
  for (const p of paths) revalidatePath(p);
}

/** Slug livre na tabela (acrescenta -2, -3… se já existir). */
async function freeSlug(
  table: typeof shopProducts | typeof shopCategories | typeof shopCollections,
  base: string,
  exceptId: string | null,
) {
  const db = getDb();
  const root = base || "item";
  for (let n = 1; n < 200; n++) {
    const s = n === 1 ? root : `${root}-${n}`;
    const [hit] = await db
      .select({ id: table.id })
      .from(table)
      .where(
        exceptId
          ? and(eq(table.slug, s), ne(table.id, exceptId))
          : eq(table.slug, s),
      );
    if (!hit) return s;
  }
  return `${root}-${Date.now()}`;
}

function omit<T extends object, K extends keyof T>(
  o: T,
  ...keys: K[]
): Omit<T, K> {
  const r = { ...o };
  for (const k of keys) delete r[k];
  return r;
}

/* ---------------- Categorias ---------------- */

export async function saveShopCategory(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const namePt = str(f, "namePt");
  if (!namePt) return { error: "O nome (PT) é obrigatório." };
  const parentRaw = str(f, "parentId");
  const parentId = parentRaw && UUID.test(parentRaw) ? parentRaw : null;
  if (parentId && parentId === id)
    return { error: "Uma categoria não pode estar dentro de si própria." };
  const db = getDb();
  if (parentId) {
    const [parent] = await db
      .select({ parentId: shopCategories.parentId })
      .from(shopCategories)
      .where(eq(shopCategories.id, parentId));
    if (!parent || parent.parentId)
      return { error: "Escolha uma categoria principal (só há dois níveis)." };
    if (id) {
      const [child] = await db
        .select({ id: shopCategories.id })
        .from(shopCategories)
        .where(eq(shopCategories.parentId, id));
      if (child)
        return {
          error:
            "Esta categoria tem subcategorias: não pode passar a ser subcategoria.",
        };
    }
  }
  const area = str(f, "area");
  const img = await imageFromForm(f, "banner", {
    folder: "loja",
    title: `categoria-${namePt}`,
  });
  if ("error" in img) return img;

  const values: typeof shopCategories.$inferInsert = {
    namePt,
    nameEn: orNull(str(f, "nameEn")),
    introPt: orNull(str(f, "introPt")),
    introEn: orNull(str(f, "introEn")),
    active: f.get("active") === "on",
    parentId,
    area: isArea(area) ? area : null,
    banner: img.image,
    slug: await freeSlug(shopCategories, slugify(str(f, "slug") || namePt), id),
  };
  let target = id;
  if (id) {
    const [prev] = await db
      .select({ parentId: shopCategories.parentId })
      .from(shopCategories)
      .where(eq(shopCategories.id, id));
    if (!prev) return { error: "Categoria não encontrada." };
    if (prev.parentId !== parentId) values.sort = await nextSort(parentId);
    await db
      .update(shopCategories)
      .set(values)
      .where(eq(shopCategories.id, id));
  } else {
    values.sort = await nextSort(parentId);
    target = (
      await db
        .insert(shopCategories)
        .values(values)
        .returning({ id: shopCategories.id })
    )[0].id;
  }
  await log(id ? "shop-category-update" : "shop-category-create", {
    id: target,
    name: namePt,
  });
  refresh(`${BO}/categorias`);
  if (!id) redirect(`${BO}/categorias/${target}?ok=1`);
  return { ok: "Guardado." };
}

async function nextSort(parentId: string | null) {
  const [r] = await getDb()
    .select({ m: max(shopCategories.sort) })
    .from(shopCategories)
    .where(
      parentId
        ? eq(shopCategories.parentId, parentId)
        : isNull(shopCategories.parentId),
    );
  return (r?.m ?? -10) + 10;
}

export async function deleteShopCategory(id: string) {
  await requireAdmin();
  const [c] = await getDb()
    .delete(shopCategories)
    .where(eq(shopCategories.id, id))
    .returning({ name: shopCategories.namePt });
  await log("shop-category-delete", { id, name: c?.name });
  refresh(`${BO}/categorias`, `${BO}/produtos`);
  redirect(`${BO}/categorias`);
}

/** Nova ordem das categorias principais (parentId null) ou das subcategorias de uma categoria. */
export async function reorderShopCategories(
  parentId: string | null,
  ids: string[],
) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: shopCategories.id })
    .from(shopCategories)
    .where(
      parentId
        ? eq(shopCategories.parentId, parentId)
        : isNull(shopCategories.parentId),
    );
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, cid, sort) =>
      t.update(shopCategories).set({ sort }).where(eq(shopCategories.id, cid)),
  );
  if (!r.error) refresh(`${BO}/categorias`);
  return r;
}

/* ---------------- Coleções ---------------- */

export async function saveShopCollection(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const namePt = str(f, "namePt");
  if (!namePt) return { error: "O nome (PT) é obrigatório." };
  const area = str(f, "area");
  const img = await imageFromForm(f, "image", {
    folder: "loja",
    title: `colecao-${namePt}`,
  });
  if ("error" in img) return img;
  const db = getDb();
  const values: typeof shopCollections.$inferInsert = {
    namePt,
    nameEn: orNull(str(f, "nameEn")),
    descPt: orNull(str(f, "descPt")),
    descEn: orNull(str(f, "descEn")),
    active: f.get("active") === "on",
    area: isArea(area) ? area : null,
    image: img.image,
    slug: await freeSlug(
      shopCollections,
      slugify(str(f, "slug") || namePt),
      id,
    ),
  };
  let target = id;
  if (id)
    await db
      .update(shopCollections)
      .set(values)
      .where(eq(shopCollections.id, id));
  else {
    const [r] = await db
      .select({ m: max(shopCollections.sort) })
      .from(shopCollections);
    values.sort = (r?.m ?? -10) + 10;
    target = (
      await db
        .insert(shopCollections)
        .values(values)
        .returning({ id: shopCollections.id })
    )[0].id;
  }
  await log(id ? "shop-collection-update" : "shop-collection-create", {
    id: target,
    name: namePt,
  });
  refresh(`${BO}/colecoes`);
  if (!id) redirect(`${BO}/colecoes/${target}?ok=1`);
  return { ok: "Guardado." };
}

export async function deleteShopCollection(id: string) {
  await requireAdmin();
  const [c] = await getDb()
    .delete(shopCollections)
    .where(eq(shopCollections.id, id))
    .returning({ name: shopCollections.namePt });
  await log("shop-collection-delete", { id, name: c?.name });
  refresh(`${BO}/colecoes`);
  redirect(`${BO}/colecoes`);
}

export async function reorderShopCollections(ids: string[]) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: shopCollections.id })
    .from(shopCollections);
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, cid, sort) =>
      t
        .update(shopCollections)
        .set({ sort })
        .where(eq(shopCollections.id, cid)),
  );
  if (!r.error) refresh(`${BO}/colecoes`);
  return r;
}

/** Ordem dos produtos dentro de uma coleção. */
export async function reorderCollectionProducts(
  collectionId: string,
  ids: string[],
) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: shopProductCollections.productId })
    .from(shopProductCollections)
    .where(eq(shopProductCollections.collectionId, collectionId));
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, pid, sort) =>
      t
        .update(shopProductCollections)
        .set({ sort })
        .where(
          and(
            eq(shopProductCollections.collectionId, collectionId),
            eq(shopProductCollections.productId, pid),
          ),
        ),
  );
  if (!r.error) refresh(`${BO}/colecoes/${collectionId}`);
  return r;
}

/* ---------------- Produtos ---------------- */

const intField = (v: string, min = 0) =>
  v === "" ? null : /^\d+$/.test(v) && Number(v) >= min ? Number(v) : NaN;

function readSpecs(f: FormData): ShopSpec[] {
  const g = (k: string) => f.getAll(k).map((x) => String(x).trim());
  const kPt = g("specKPt"),
    kEn = g("specKEn"),
    vPt = g("specVPt"),
    vEn = g("specVEn");
  return kPt
    .map((k, i) => ({
      kPt: k,
      kEn: kEn[i] || undefined,
      vPt: vPt[i] ?? "",
      vEn: vEn[i] || undefined,
    }))
    .filter((s) => s.kPt && s.vPt)
    .map((s) => JSON.parse(JSON.stringify(s)) as ShopSpec);
}

export async function saveShopProduct(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const namePt = str(f, "namePt");
  if (!namePt) return { error: "O nome (PT) é obrigatório." };
  const price = parseEuro(str(f, "price"));
  if (price === null || Number.isNaN(price))
    return { error: "Preço inválido (ex.: 12,50)." };
  const sale = parseEuro(str(f, "salePrice"));
  if (Number.isNaN(sale))
    return { error: "Preço de promoção inválido (ex.: 9,90)." };
  if (sale !== null && sale >= price)
    return {
      error: "O preço de promoção tem de ser mais baixo do que o preço normal.",
    };
  const saleFrom = str(f, "saleFrom"),
    saleUntil = str(f, "saleUntil"),
    newUntil = str(f, "newUntil");
  if ([saleFrom, saleUntil, newUntil].some((d) => d && !DATE.test(d)))
    return { error: "Data inválida." };
  if (saleFrom && saleUntil && saleUntil < saleFrom)
    return { error: "A promoção termina antes de começar." };
  const vatRate = Number(str(f, "vatRate"));
  if (!VAT_RATES.includes(vatRate)) return { error: "Taxa de IVA inválida." };
  const weight = intField(str(f, "weight"), 0);
  if (Number.isNaN(weight))
    return { error: "Peso inválido (gramas, número inteiro)." };
  const status = str(f, "status") === "published" ? "published" : "draft";

  const values: typeof shopProducts.$inferInsert = {
    namePt,
    nameEn: orNull(str(f, "nameEn")),
    subtitlePt: orNull(str(f, "subtitlePt")),
    subtitleEn: orNull(str(f, "subtitleEn")),
    descPt: orNull(str(f, "descPt")),
    descEn: orNull(str(f, "descEn")),
    status,
    priceCents: price,
    salePriceCents: sale,
    saleFrom: sale !== null ? orNull(saleFrom) : null,
    saleUntil: sale !== null ? orNull(saleUntil) : null,
    vatRate,
    sku: orNull(str(f, "sku")),
    ean: orNull(str(f, "ean")),
    weightGrams: weight,
    newUntil: orNull(newUntil),
    pickupOnly: f.get("pickupOnly") === "on",
    alcohol: f.get("alcohol") === "on",
    specs: readSpecs(f),
    slug: await freeSlug(shopProducts, slugify(str(f, "slug") || namePt), id),
  };

  const db = getDb();
  const catIds = f
    .getAll("cat")
    .map(String)
    .filter((x) => UUID.test(x));
  const collIds = f
    .getAll("coll")
    .map(String)
    .filter((x) => UUID.test(x));
  let target = id;
  let initial = 0;
  if (!id) {
    const s = intField(str(f, "stock"), 0);
    if (Number.isNaN(s)) return { error: "Stock inicial inválido." };
    initial = s ?? 0;
  }

  await db.transaction(async (t) => {
    if (id)
      await t.update(shopProducts).set(values).where(eq(shopProducts.id, id));
    else
      target = (
        await t
          .insert(shopProducts)
          .values({ ...values, stock: initial })
          .returning({ id: shopProducts.id })
      )[0].id;
    const pid = target!;
    await t
      .delete(shopProductCategories)
      .where(eq(shopProductCategories.productId, pid));
    if (catIds.length)
      await t
        .insert(shopProductCategories)
        .values(catIds.map((categoryId) => ({ productId: pid, categoryId })));
    // Coleções: mantém a ordem das que ficam; as novas entram no fim.
    const prev = await t
      .select()
      .from(shopProductCollections)
      .where(eq(shopProductCollections.productId, pid));
    const gone = prev
      .filter((p) => !collIds.includes(p.collectionId))
      .map((p) => p.collectionId);
    if (gone.length)
      await t
        .delete(shopProductCollections)
        .where(
          and(
            eq(shopProductCollections.productId, pid),
            inArray(shopProductCollections.collectionId, gone),
          ),
        );
    for (const cid of collIds.filter(
      (c) => !prev.some((p) => p.collectionId === c),
    )) {
      const [m] = await t
        .select({ m: max(shopProductCollections.sort) })
        .from(shopProductCollections)
        .where(eq(shopProductCollections.collectionId, cid));
      await t.insert(shopProductCollections).values({
        productId: pid,
        collectionId: cid,
        sort: (m?.m ?? -10) + 10,
      });
    }
    if (!id && initial > 0)
      await t.insert(shopStockMovements).values({
        productId: pid,
        delta: initial,
        after: initial,
        reason: "inicial",
        userEmail: staff.email,
      });
  });

  await log(id ? "shop-product-update" : "shop-product-create", {
    id: target,
    name: namePt,
    status,
    priceCents: price,
  });
  refresh(`${BO}/produtos`, `${BO}/stock`);
  if (!id) redirect(`${BO}/produtos/${target}?ok=1`);
  return {
    ok:
      status === "published"
        ? "Guardado. Publicado (aparece na loja quando ela abrir)."
        : "Guardado como rascunho (não aparece na loja).",
  };
}

export async function deleteShopProduct(id: string) {
  await requireAdmin();
  // Fase 3: um produto com encomendas não se apaga (passa a rascunho).
  const [p] = await getDb()
    .delete(shopProducts)
    .where(eq(shopProducts.id, id))
    .returning({ name: shopProducts.namePt });
  await log("shop-product-delete", { id, name: p?.name });
  refresh(`${BO}/produtos`, `${BO}/stock`);
  redirect(`${BO}/produtos`);
}

/** Cópia em rascunho (fotos, variantes, categorias e coleções), com stock a zero. */
export async function duplicateShopProduct(id: string) {
  await requireAdmin();
  const db = getDb();
  const [p] = await db
    .select()
    .from(shopProducts)
    .where(eq(shopProducts.id, id));
  if (!p) redirect(`${BO}/produtos`);
  const slug = await freeSlug(shopProducts, `${p.slug}-copia`, null);
  const newId = await db.transaction(async (t) => {
    const rest = omit(p, "id", "createdAt", "updatedAt");
    const [n] = await t
      .insert(shopProducts)
      .values({
        ...rest,
        slug,
        namePt: `${p.namePt} (cópia)`,
        status: "draft",
        stock: 0,
      })
      .returning({ id: shopProducts.id });
    const imgs = await t
      .select()
      .from(shopProductImages)
      .where(eq(shopProductImages.productId, id));
    if (imgs.length)
      await t
        .insert(shopProductImages)
        .values(imgs.map((i) => ({ ...omit(i, "id"), productId: n.id })));
    const vars = await t
      .select()
      .from(shopVariants)
      .where(eq(shopVariants.productId, id));
    if (vars.length)
      await t
        .insert(shopVariants)
        .values(
          vars.map((v) => ({ ...omit(v, "id"), productId: n.id, stock: 0 })),
        );
    const cats = await t
      .select()
      .from(shopProductCategories)
      .where(eq(shopProductCategories.productId, id));
    if (cats.length)
      await t
        .insert(shopProductCategories)
        .values(cats.map((c) => ({ ...c, productId: n.id })));
    const colls = await t
      .select()
      .from(shopProductCollections)
      .where(eq(shopProductCollections.productId, id));
    if (colls.length)
      await t
        .insert(shopProductCollections)
        .values(colls.map((c) => ({ ...c, productId: n.id })));
    return n.id;
  });
  await log("shop-product-duplicate", { from: id, id: newId, name: p.namePt });
  refresh(`${BO}/produtos`);
  redirect(`${BO}/produtos/${newId}?copia=1`);
}

/* ---------------- Fotos ---------------- */

export async function addShopImages(
  productId: string,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const files = f
    .getAll("files")
    .filter((x): x is File => x instanceof File && x.size > 0);
  if (!files.length) return { error: "Escolha uma ou mais fotografias." };
  if (files.length > 12)
    return { error: "No máximo 12 fotografias de cada vez." };
  const db = getDb();
  const [p] = await db
    .select({ slug: shopProducts.slug })
    .from(shopProducts)
    .where(eq(shopProducts.id, productId));
  if (!p) return { error: "Produto não encontrado." };
  const [m] = await db
    .select({ m: max(shopProductImages.sort) })
    .from(shopProductImages)
    .where(eq(shopProductImages.productId, productId));
  let sort = (m?.m ?? -10) + 10;
  const urls: string[] = [];
  try {
    for (const file of files)
      urls.push(
        await uploadImage(file, "loja", { maxSize: 2000, name: p.slug }),
      );
  } catch (e) {
    return {
      error:
        e instanceof UploadError ? e.message : "Falha a guardar a fotografia.",
    };
  }
  await db
    .insert(shopProductImages)
    .values(urls.map((url) => ({ productId, url, sort: (sort += 10) - 10 })));
  await log("shop-images-add", { productId, n: urls.length });
  refresh(`${BO}/produtos/${productId}`, `${BO}/produtos`);
  return {
    ok:
      urls.length === 1
        ? "Fotografia adicionada."
        : `${urls.length} fotografias adicionadas.`,
  };
}

export async function deleteShopImage(productId: string, imageId: string) {
  await requireAdmin();
  await getDb()
    .delete(shopProductImages)
    .where(
      and(
        eq(shopProductImages.id, imageId),
        eq(shopProductImages.productId, productId),
      ),
    );
  await log("shop-image-delete", { productId, imageId });
  refresh(`${BO}/produtos/${productId}`, `${BO}/produtos`);
}

export async function reorderShopImages(productId: string, ids: string[]) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: shopProductImages.id })
    .from(shopProductImages)
    .where(eq(shopProductImages.productId, productId));
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, iid, sort) =>
      t
        .update(shopProductImages)
        .set({ sort })
        .where(eq(shopProductImages.id, iid)),
  );
  if (!r.error) refresh(`${BO}/produtos/${productId}`, `${BO}/produtos`);
  return r;
}

/* ---------------- Variantes ---------------- */

export async function saveShopVariant(
  productId: string,
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const namePt = str(f, "namePt");
  if (!namePt) return { error: "Nome obrigatório (ex.: M)." };
  const price = parseEuro(str(f, "price"));
  if (Number.isNaN(price)) return { error: "Preço inválido." };
  const db = getDb();
  const values = {
    namePt,
    nameEn: orNull(str(f, "nameEn")),
    sku: orNull(str(f, "sku")),
    priceCents: price,
    active: f.get("active") === "on",
  };
  if (id) {
    await db
      .update(shopVariants)
      .set(values)
      .where(
        and(eq(shopVariants.id, id), eq(shopVariants.productId, productId)),
      );
  } else {
    const stock = intField(str(f, "stock"), 0);
    if (Number.isNaN(stock)) return { error: "Stock inválido." };
    const [m] = await db
      .select({ m: max(shopVariants.sort) })
      .from(shopVariants)
      .where(eq(shopVariants.productId, productId));
    const [v] = await db
      .insert(shopVariants)
      .values({
        ...values,
        productId,
        stock: stock ?? 0,
        sort: (m?.m ?? -10) + 10,
      })
      .returning({ id: shopVariants.id });
    if (stock)
      await db.insert(shopStockMovements).values({
        productId,
        variantId: v.id,
        delta: stock,
        after: stock,
        reason: "inicial",
        userEmail: staff.email,
      });
  }
  await log(id ? "shop-variant-update" : "shop-variant-create", {
    productId,
    id,
    name: namePt,
  });
  refresh(`${BO}/produtos/${productId}`, `${BO}/stock`);
  return { ok: id ? "Variante guardada." : "Variante adicionada." };
}

export async function deleteShopVariant(productId: string, id: string) {
  await requireAdmin();
  // Fase 3: com encomendas, desativa em vez de apagar.
  await getDb()
    .delete(shopVariants)
    .where(and(eq(shopVariants.id, id), eq(shopVariants.productId, productId)));
  await log("shop-variant-delete", { productId, id });
  refresh(`${BO}/produtos/${productId}`, `${BO}/stock`);
}

export async function reorderShopVariants(productId: string, ids: string[]) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: shopVariants.id })
    .from(shopVariants)
    .where(eq(shopVariants.productId, productId));
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, vid, sort) =>
      t.update(shopVariants).set({ sort }).where(eq(shopVariants.id, vid)),
  );
  if (!r.error) refresh(`${BO}/produtos/${productId}`);
  return r;
}

/* ---------------- Stock ---------------- */

/**
 * Acerto de stock de um produto (sem variantes) ou de uma variante.
 * "entrada" soma, "venda-loja"/"quebra" subtraem, "acerto" fixa o valor contado.
 */
export async function adjustShopStock(
  productId: string,
  variantId: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const reason = STOCK_REASONS.find((r) => r.value === str(f, "reason"));
  if (!reason) return { error: "Escolha o motivo." };
  const raw = str(f, "qty");
  if (!/^\d+$/.test(raw))
    return {
      error:
        reason.sign === 0
          ? "Indique o stock contado (número inteiro)."
          : "Indique a quantidade (número inteiro).",
    };
  const qty = Number(raw);
  if (reason.sign !== 0 && qty === 0)
    return { error: "A quantidade tem de ser maior do que zero." };
  const note = orNull(str(f, "note").slice(0, 200));
  const db = getDb();

  const result = await db.transaction(async (t) => {
    const table = variantId ? shopVariants : shopProducts;
    const where = variantId
      ? and(
          eq(shopVariants.id, variantId),
          eq(shopVariants.productId, productId),
        )
      : eq(shopProducts.id, productId);
    const [cur] = await t
      .select({ stock: table.stock })
      .from(table)
      .where(where)
      .for("update");
    if (!cur) return { error: "Produto não encontrado." };
    const after = reason.sign === 0 ? qty : cur.stock + reason.sign * qty;
    if (after < 0) return { error: `Só há ${cur.stock} em stock.` };
    const delta = after - cur.stock;
    if (delta === 0) return { ok: "O stock já era esse; nada mudou." };
    await t
      .update(table)
      .set({ stock: sql`${table.stock} + ${delta}` })
      .where(where);
    await t.insert(shopStockMovements).values({
      productId,
      variantId,
      delta,
      after,
      reason: reason.value,
      note,
      userEmail: staff.email,
    });
    return { ok: `Stock: ${cur.stock} → ${after}.` };
  });
  if (result.ok) {
    await log("shop-stock-adjust", {
      productId,
      variantId,
      reason: reason.value,
      qty,
      note,
    });
    refresh(`${BO}/produtos/${productId}`, `${BO}/stock`, `${BO}/produtos`);
  }
  return result;
}

/* ---------------- Definições ---------------- */

export async function saveShopSettings(
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const values = {
    open: f.get("open") === "on",
    noticePt: orNull(str(f, "noticePt").slice(0, 300)),
    noticeEn: orNull(str(f, "noticeEn").slice(0, 300)),
  };
  await getDb()
    .insert(shopSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: shopSettings.id, set: values });
  await log("shop-settings", values);
  refresh(`${BO}/definicoes`);
  return {
    ok: values.open
      ? "Guardado. A loja está aberta ao público."
      : "Guardado. A loja está fechada: o público vê “em breve”.",
  };
}
