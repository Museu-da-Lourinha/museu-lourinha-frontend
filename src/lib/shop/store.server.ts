import { unstable_cache } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  shopCategories,
  shopCollections,
  shopProductCategories,
  shopProductCollections,
  shopProductImages,
  shopProducts,
  shopSettings,
  shopVariants,
} from "@/lib/db/schema";
import { currentStaff } from "@/lib/auth/session";
import type { Store, StoreCategory, StoreProduct } from "./store";

/** Catálogo publicado da loja. Em cache 5 min; o backoffice invalida-o ao guardar (tag "shop"). */
export const loadStore = unstable_cache(
  async (): Promise<Store> => {
    const db = getDb();
    const [cats, colls, prods, imgs, vars, pc, pcol] = await Promise.all([
      db
        .select()
        .from(shopCategories)
        .where(eq(shopCategories.active, true))
        .orderBy(asc(shopCategories.sort), asc(shopCategories.namePt)),
      db
        .select()
        .from(shopCollections)
        .where(eq(shopCollections.active, true))
        .orderBy(asc(shopCollections.sort)),
      db
        .select()
        .from(shopProducts)
        .where(eq(shopProducts.status, "published"))
        .orderBy(desc(shopProducts.createdAt)),
      db.select().from(shopProductImages).orderBy(asc(shopProductImages.sort)),
      db
        .select()
        .from(shopVariants)
        .where(eq(shopVariants.active, true))
        .orderBy(asc(shopVariants.sort)),
      db.select().from(shopProductCategories),
      db.select().from(shopProductCollections),
    ]);
    const cat = (c: (typeof cats)[number]): StoreCategory => ({
      id: c.id,
      slug: c.slug,
      parentId: c.parentId,
      name: { pt: c.namePt, en: c.nameEn },
      intro: { pt: c.introPt, en: c.introEn },
      banner: c.banner,
      icon: c.icon,
      area: c.area,
    });
    const mains = cats
      .filter((c) => !c.parentId)
      .map((c) => ({
        ...cat(c),
        subs: cats.filter((s) => s.parentId === c.id).map(cat),
      }));
    const activeCats = new Set(cats.map((c) => c.id));
    const activeColls = new Set(colls.map((c) => c.id));
    const products: StoreProduct[] = prods.map((p) => {
      const variants = vars
        .filter((v) => v.productId === p.id)
        .map((v) => ({
          id: v.id,
          name: { pt: v.namePt, en: v.nameEn },
          priceCents: v.priceCents,
          stock: v.stock,
        }));
      return {
        id: p.id,
        slug: p.slug,
        name: { pt: p.namePt, en: p.nameEn },
        subtitle: { pt: p.subtitlePt, en: p.subtitleEn },
        desc: { pt: p.descPt, en: p.descEn },
        priceCents: p.priceCents,
        salePriceCents: p.salePriceCents,
        saleFrom: p.saleFrom,
        saleUntil: p.saleUntil,
        sku: p.sku,
        ean: p.ean,
        newUntil: p.newUntil,
        pickupOnly: p.pickupOnly,
        alcohol: p.alcohol,
        specs: p.specs,
        images: imgs.filter((i) => i.productId === p.id).map((i) => i.url),
        variants,
        stock: variants.length
          ? variants.reduce((s, v) => s + Math.max(0, v.stock), 0)
          : p.stock,
        catIds: pc
          .filter((x) => x.productId === p.id && activeCats.has(x.categoryId))
          .map((x) => x.categoryId),
        colls: Object.fromEntries(
          pcol
            .filter(
              (x) => x.productId === p.id && activeColls.has(x.collectionId),
            )
            .map((x) => [x.collectionId, x.sort]),
        ),
        createdAt: p.createdAt.toISOString(),
      };
    });
    return {
      categories: mains,
      collections: colls.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: { pt: c.namePt, en: c.nameEn },
        desc: { pt: c.descPt, en: c.descEn },
        image: c.image,
        icon: c.icon,
        area: c.area,
      })),
      products,
    };
  },
  ["shop-store-v1"],
  { revalidate: 300, tags: ["shop"] },
);

export type ShopSettings = {
  open: boolean;
  notice: { pt: string | null; en: string | null };
};

export const loadShopSettings = unstable_cache(
  async (): Promise<ShopSettings> => {
    const [s] = await getDb()
      .select()
      .from(shopSettings)
      .where(eq(shopSettings.id, 1));
    return {
      open: s?.open ?? false,
      notice: { pt: s?.noticePt ?? null, en: s?.noticeEn ?? null },
    };
  },
  ["shop-settings-v1"],
  { revalidate: 300, tags: ["shop"] },
);

/**
 * Quem vê a loja: aberta → todos; fechada → só a equipa com sessão no
 * backoffice (pré-visualização). O público vê a página "em breve".
 */
export async function shopAccess(): Promise<
  ShopSettings & { preview: boolean; visible: boolean }
> {
  const s = await loadShopSettings();
  if (s.open) return { ...s, preview: false, visible: true };
  const staff = await currentStaff().catch(() => null);
  return { ...s, preview: !!staff, visible: !!staff };
}
