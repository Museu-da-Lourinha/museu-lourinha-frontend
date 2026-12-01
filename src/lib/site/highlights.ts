import { and, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { siteHighlights } from "@/lib/db/schema";
import { lisbonToday } from "@/lib/bilheteira/availability";

export type PublicHighlight = {
  id: string;
  eyebrow: string | null;
  title: string;
  text: string | null;
  image: string | null;
  ctaText: string | null;
  ctaLink: string | null;
};

/** Destaque a mostrar hoje (ligado e dentro das datas), no idioma pedido. */
export async function activeHighlight(locale: string): Promise<PublicHighlight | null> {
  const today = lisbonToday().date;
  const [h] = await getDb()
    .select()
    .from(siteHighlights)
    .where(
      and(
        eq(siteHighlights.enabled, true),
        or(isNull(siteHighlights.startsOn), lte(siteHighlights.startsOn, today)),
        or(isNull(siteHighlights.endsOn), gte(siteHighlights.endsOn, today)),
      ),
    )
    .orderBy(desc(siteHighlights.updatedAt))
    .limit(1);
  if (!h) return null;
  const en = locale === "en";
  let link = h.ctaLink;
  // Caminhos internos levam o idioma: /visitar → /pt/visitar
  if (link?.startsWith("/") && !/^\/(pt|en)(\/|$)/.test(link)) link = `/${locale}${link}`;
  return {
    id: h.id,
    eyebrow: (en && h.eyebrowEn) || h.eyebrowPt,
    title: (en && h.titleEn) || h.titlePt,
    text: (en && h.textEn) || h.textPt,
    image: h.image,
    ctaText: (en && h.ctaTextEn) || h.ctaTextPt,
    ctaLink: link,
  };
}
