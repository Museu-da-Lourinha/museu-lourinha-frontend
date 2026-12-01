import type { MetadataRoute } from "next";
import { isIndexable, publicSiteUrl } from "@/lib/seo";

/**
 * /obrigado e /pesquisa não se bloqueiam aqui: têm noindex, e o Google tem de as poder ler para o ver.
 * Gerado a cada pedido, para seguir o domínio e o ambiente (previews da Vercel não se indexam). */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = publicSiteUrl();
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/media/"],
      disallow: [
        "/backoffice",
        "/api/",
        "/*/bilheteira/encomenda/",
        "/*/bilheteira/pagamento-teste/",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
