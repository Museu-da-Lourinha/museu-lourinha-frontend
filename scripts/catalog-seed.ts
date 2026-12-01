/**
 * Carrega o catálogo inicial (src/data/bilheteira.ts, vindo do Regiondo) para a
 * base de dados. Só insere o que ainda não existe: nunca apaga nem sobrepõe o
 * que foi editado no backoffice.
 * Uso: npm run catalog:seed
 */
import { PRODUCTS } from "@/data/bilheteira";
import { getDb } from "@/lib/db";
import { products, ticketTypes } from "@/lib/db/schema";

async function main() {
  const db = getDb();
  let p = 0;
  let t = 0;
  for (const [i, x] of PRODUCTS.entries()) {
    const r = await db
      .insert(products)
      .values({
        slug: x.slug,
        regiondoId: x.regiondoId,
        group: x.group,
        sort: i,
        namePt: x.name.pt,
        nameEn: x.name.en ?? null,
        image: x.image,
        description: x.description,
        details: x.details,
        info: x.info,
        bring: x.bring,
        highlights: x.highlights,
        duration: x.duration ?? null,
        weekdays: x.weekdays,
        sessions: x.sessions,
        capacity: x.capacity,
        leadDays: x.leadDays,
      })
      .onConflictDoNothing()
      .returning({ slug: products.slug });
    p += r.length;
    for (const [j, k] of x.tickets.entries()) {
      const rt = await db
        .insert(ticketTypes)
        .values({
          id: k.id,
          productSlug: x.slug,
          sort: j,
          namePt: k.name.pt,
          nameEn: k.name.en ?? null,
          notePt: k.note?.pt ?? null,
          noteEn: k.note?.en ?? null,
          priceCents: k.priceCents,
          minQty: k.minQty,
          maxQty: k.maxQty,
          seats: k.seats,
        })
        .onConflictDoNothing()
        .returning({ id: ticketTypes.id });
      t += rt.length;
    }
  }
  console.log(`Catálogo: ${p} visitas e ${t} tipos de bilhete novos.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
