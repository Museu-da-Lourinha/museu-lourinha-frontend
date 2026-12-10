import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { OWN_SHOP } from "@/lib/bilheteira/catalog";
import { SITE_V2 } from "@/lib/features";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { absUrl } from "@/lib/seo";
import { LEGAL_PATHS } from "@/data/legal";

/** Gerado a cada pedido: os produtos da bilheteira mudam no backoffice. */
export const dynamic = "force-dynamic";

type Page = { path: string; changeFrequency: "weekly" | "monthly"; priority: number };

/** Páginas públicas (as mesmas nas duas línguas). /pesquisa fica de fora (noindex). */
const PAGES: Page[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: ROUTES.visitar, changeFrequency: "monthly", priority: 0.9 },
  { path: ROUTES.bilheteira, changeFrequency: "weekly", priority: 0.9 },
  { path: ROUTES.museu, changeFrequency: "monthly", priority: 0.8 },
  { path: ROUTES.exposicoes, changeFrequency: "monthly", priority: 0.8 },
  { path: ROUTES.investigacao, changeFrequency: "monthly", priority: 0.7 },
  { path: ROUTES.geal, changeFrequency: "monthly", priority: 0.6 },
  { path: ROUTES.guardioes, changeFrequency: "monthly", priority: 0.6 },
  { path: ROUTES.apoiar, changeFrequency: "monthly", priority: 0.6 },
  ...(SITE_V2 ? [{ path: ROUTES.loja, changeFrequency: "monthly", priority: 0.5 } as Page] : []),
  ...Object.values(LEGAL_PATHS).map((path): Page => ({ path, changeFrequency: "monthly", priority: 0.2 })),
];

/** Produtos ativos da bilheteira própria. Se a base de dados falhar, o sitemap sai sem eles. */
async function productPages(): Promise<Page[]> {
  if (!OWN_SHOP) return [];
  try {
    const products = await loadCatalog();
    return products
      .filter((p) => p.active)
      .map((p) => ({ path: `${ROUTES.bilheteira}/${p.slug}`, changeFrequency: "weekly", priority: 0.7 }));
  } catch (err) {
    console.error("[sitemap] catálogo da bilheteira indisponível:", err);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [...PAGES, ...(await productPages())];
  return pages.flatMap(({ path, changeFrequency, priority }) => {
    const languages = {
      ...Object.fromEntries(routing.locales.map((l) => [l, absUrl(l, path)])),
      "x-default": absUrl(routing.defaultLocale, path),
    };
    return routing.locales.map((locale) => ({
      url: absUrl(locale, path),
      changeFrequency,
      priority,
      alternates: { languages },
    }));
  });
}
