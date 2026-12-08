import type { ShopArea, ShopSpec } from "@/lib/db/schema";

/**
 * Loja pública: tipos e funções puras sobre o catálogo publicado
 * (carregado em store.server.ts). Servem o servidor e os componentes.
 */

export type Tx = { pt: string; en: string | null };
export const tx = (t: Tx, locale: string) =>
  locale === "en" && t.en ? t.en : t.pt;
export const txOrNull = (
  t: { pt: string | null; en: string | null },
  locale: string,
) => (locale === "en" && t.en ? t.en : t.pt);

export type StoreCategory = {
  id: string;
  slug: string;
  parentId: string | null;
  name: Tx;
  intro: { pt: string | null; en: string | null };
  banner: string | null;
  icon: string | null;
  area: ShopArea | null;
};
export type StoreMainCategory = StoreCategory & { subs: StoreCategory[] };

export type StoreCollection = {
  id: string;
  slug: string;
  name: Tx;
  desc: { pt: string | null; en: string | null };
  image: string | null;
  icon: string | null;
  area: ShopArea | null;
};

export type StoreVariant = {
  id: string;
  name: Tx;
  priceCents: number | null;
  stock: number;
};

export type StoreProduct = {
  id: string;
  slug: string;
  name: Tx;
  subtitle: { pt: string | null; en: string | null };
  desc: { pt: string | null; en: string | null };
  priceCents: number;
  salePriceCents: number | null;
  saleFrom: string | null;
  saleUntil: string | null;
  sku: string | null;
  ean: string | null;
  newUntil: string | null;
  pickupOnly: boolean;
  alcohol: boolean;
  specs: ShopSpec[];
  images: string[];
  variants: StoreVariant[];
  /** Stock total (do produto ou soma das variantes à venda). */
  stock: number;
  catIds: string[];
  /** Coleção → posição do produto nessa coleção. */
  colls: Record<string, number>;
  createdAt: string;
};

export type Store = {
  categories: StoreMainCategory[];
  collections: StoreCollection[];
  products: StoreProduct[];
};

/** Hoje em Lisboa (AAAA-MM-DD). */
export const todayLisbon = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export function onSale(p: StoreProduct, today: string) {
  return (
    p.salePriceCents != null &&
    (!p.saleFrom || p.saleFrom <= today) &&
    (!p.saleUntil || p.saleUntil >= today)
  );
}
/** Preço atual e, em promoção, o preço anterior. */
export function priceOf(
  p: StoreProduct,
  today: string,
): { now: number; was: number | null } {
  return onSale(p, today)
    ? { now: p.salePriceCents!, was: p.priceCents }
    : { now: p.priceCents, was: null };
}
export const isNew = (p: StoreProduct, today: string) =>
  !!p.newUntil && p.newUntil >= today;
export const soldOut = (p: StoreProduct) => p.stock <= 0;

export const eurFmt = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale === "en" ? "en-IE" : "pt-PT", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);

export function categoryBySlug(store: Store, slug: string) {
  return store.categories.find((c) => c.slug === slug);
}

/** Categoria principal onde o produto aparece primeiro (para o cartão e a breadcrumb). */
export function mainCategoryOf(
  store: Store,
  p: StoreProduct,
): { main: StoreMainCategory; sub: StoreCategory | null } | null {
  for (const c of store.categories) {
    const sub = c.subs.find((s) => p.catIds.includes(s.id));
    if (sub) return { main: c, sub };
    if (p.catIds.includes(c.id)) return { main: c, sub: null };
  }
  return null;
}

export function productsInCategory(
  store: Store,
  c: StoreMainCategory,
  subSlug?: string,
) {
  const ids = subSlug
    ? c.subs.filter((s) => s.slug === subSlug).map((s) => s.id)
    : [c.id, ...c.subs.map((s) => s.id)];
  return store.products.filter((p) => p.catIds.some((id) => ids.includes(id)));
}

export function productsInCollection(store: Store, collId: string) {
  return store.products
    .filter((p) => collId in p.colls)
    .sort((a, b) => a.colls[collId] - b.colls[collId]);
}

/** Novidades: com selo "Novo" em vigor; se não houver, os mais recentes. */
export function newProducts(store: Store, today: string, n = 8) {
  const fresh = store.products.filter((p) => isNew(p, today));
  return (
    fresh.length
      ? fresh
      : [...store.products].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        )
  ).slice(0, n);
}

export function relatedTo(store: Store, p: StoreProduct, n = 4) {
  const score = (o: StoreProduct) =>
    o.catIds.filter((c) => p.catIds.includes(c)).length * 2 +
    Object.keys(o.colls).filter((c) => c in p.colls).length;
  return store.products
    .filter((o) => o.id !== p.id && score(o) > 0)
    .sort(
      (a, b) => score(b) - score(a) || Number(soldOut(a)) - Number(soldOut(b)),
    )
    .slice(0, n);
}

export type SortKey = "novidades" | "nome" | "preco-asc" | "preco-desc";
/** "novidades" mantém a ordem de chegada (a lista já vem por mais recente) com os esgotados no fim. */
export function sortProducts(
  list: StoreProduct[],
  ordem: string | undefined,
  locale: string,
  today: string,
  keepOrder = false,
) {
  const out = [...list];
  const price = (p: StoreProduct) => priceOf(p, today).now;
  if (ordem === "nome")
    out.sort((a, b) =>
      tx(a.name, locale).localeCompare(tx(b.name, locale), locale),
    );
  else if (ordem === "preco-asc") out.sort((a, b) => price(a) - price(b));
  else if (ordem === "preco-desc") out.sort((a, b) => price(b) - price(a));
  else if (!keepOrder)
    out.sort(
      (a, b) =>
        Number(isNew(b, today)) - Number(isNew(a, today)) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  return out.sort((a, b) => Number(soldOut(a)) - Number(soldOut(b)));
}
