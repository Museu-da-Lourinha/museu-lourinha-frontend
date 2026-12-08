/**
 * Loja Online: carrega as 7 categorias aprovadas pelo Museu (com subcategorias)
 * e as 4 coleções das áreas do Museu. Só corre em tabelas vazias; não cria
 * produtos nem preços (são carregados pelo Museu no backoffice).
 * Uso: npm run shop:seed
 */
import { count } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { shopCategories, shopCollections } from "@/lib/db/schema";
import { SHOP_CATEGORIES, SHOP_COLLECTIONS } from "@/data/loja-maquete";

async function main() {
  const db = getDb();
  const [{ n: cats }] = await db.select({ n: count() }).from(shopCategories);
  if (cats === 0) {
    for (const [i, c] of SHOP_CATEGORIES.entries()) {
      const [parent] = await db
        .insert(shopCategories)
        .values({
          slug: c.slug,
          sort: i * 10,
          namePt: c.name.pt,
          nameEn: c.name.en,
          banner: c.banner,
          icon: c.icon,
          area: c.area,
        })
        .returning({ id: shopCategories.id });
      await db
        .insert(shopCategories)
        .values(
          c.subs.map((s, k) => ({
            parentId: parent.id,
            slug: `${c.slug}-${s.slug}`,
            sort: k * 10,
            namePt: s.name.pt,
            nameEn: s.name.en,
          })),
        );
    }
    console.log(`Categorias: ${SHOP_CATEGORIES.length} (+ subcategorias).`);
  } else console.log("Categorias: já existem, não mexi.");

  const [{ n: colls }] = await db.select({ n: count() }).from(shopCollections);
  if (colls === 0) {
    await db
      .insert(shopCollections)
      .values(
        SHOP_COLLECTIONS.map((c, i) => ({
          slug: c.slug,
          sort: i * 10,
          namePt: c.name.pt,
          nameEn: c.name.en,
          image: c.image,
          icon: c.icon,
          area: c.area,
        })),
      );
    console.log(`Coleções: ${SHOP_COLLECTIONS.length}.`);
  } else console.log("Coleções: já existem, não mexi.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
