import { and, asc, gte, lte } from "drizzle-orm";
import { cache } from "react";
import type { BookingGroup, Product } from "@/data/bilheteira";
import { getDb } from "@/lib/db";
import { closures, products, ticketTypes } from "@/lib/db/schema";
import { addDays, lisbonToday } from "./availability";

/**
 * Catálogo lido da base de dados (só servidor). Por pedido, uma só leitura
 * (React cache). Devolve o mesmo tipo `Product` usado em todo o código, com as
 * datas fechadas do próximo ano.
 */

type Row = typeof products.$inferSelect;
type TicketRow = typeof ticketTypes.$inferSelect;

function toProduct(p: Row, tks: TicketRow[], cls: { date: string; productSlug: string | null; sessionStart: string | null }[]): Product {
  return {
    slug: p.slug,
    regiondoId: p.regiondoId ?? "",
    group: p.group,
    active: p.active,
    name: { pt: p.namePt, en: p.nameEn ?? undefined },
    image: p.image,
    description: p.description,
    details: p.details,
    info: p.info,
    bring: p.bring,
    highlights: p.highlights,
    duration: p.duration ?? undefined,
    weekdays: p.weekdays,
    sessions: p.sessions,
    capacity: p.capacity,
    leadDays: p.leadDays,
    tickets: tks
      .filter((t) => t.productSlug === p.slug)
      .map((t) => ({
        id: t.id,
        active: t.active,
        name: { pt: t.namePt, en: t.nameEn ?? undefined },
        note: t.notePt ? { pt: t.notePt, en: t.noteEn ?? undefined } : undefined,
        priceCents: t.priceCents,
        minQty: t.minQty,
        maxQty: t.maxQty,
        seats: t.seats,
        ...(t.covers && Object.keys(t.covers).length ? { covers: t.covers } : {}),
        ...(t.groupOf?.length ? { groupOf: t.groupOf } : {}),
        ...(t.requiresId ? { requiresId: true } : {}),
      })),
    closures: cls.filter((c) => !c.productSlug || c.productSlug === p.slug).map((c) => ({ date: c.date, sessionStart: c.sessionStart })),
  };
}

/** Todas as visitas (incluindo inativas), com bilhetes e fechos. */
export const loadCatalog = cache(async (): Promise<Product[]> => {
  const db = getDb();
  const today = lisbonToday().date;
  const [ps, tks, cls] = await Promise.all([
    db.select().from(products).orderBy(asc(products.group), asc(products.sort), asc(products.namePt)),
    db.select().from(ticketTypes).orderBy(asc(ticketTypes.sort), asc(ticketTypes.namePt)),
    db
      .select({ date: closures.date, productSlug: closures.productSlug, sessionStart: closures.sessionStart })
      .from(closures)
      .where(and(gte(closures.date, today), lte(closures.date, addDays(today, 400)))),
  ]);
  return ps.map((p) => toProduct(p, tks, cls));
});

/** Visita à venda (ativa), só com os bilhetes ativos. */
export async function getProduct(slug: string, opts: { includeInactive?: boolean } = {}): Promise<Product | undefined> {
  const p = (await loadCatalog()).find((x) => x.slug === slug);
  if (!p) return undefined;
  if (opts.includeInactive) return p;
  if (!p.active) return undefined;
  return { ...p, tickets: p.tickets.filter((t) => t.active !== false) };
}

export async function productsIn(group: BookingGroup): Promise<Product[]> {
  return (await loadCatalog())
    .filter((p) => p.group === group && p.active)
    .map((p) => ({ ...p, tickets: p.tickets.filter((t) => t.active !== false) }));
}

/** Fechos de uma data (para o backoffice). */
export async function closuresBetween(from: string, to: string) {
  return getDb()
    .select()
    .from(closures)
    .where(and(gte(closures.date, from), lte(closures.date, to)))
    .orderBy(asc(closures.date));
}

