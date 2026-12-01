import { getTranslations } from "next-intl/server";
import { breadcrumbJsonLd, jsonLdHtml } from "@/lib/seo";

/** Dados estruturados (schema.org). Invisível: não mexe no layout. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(data)} />;
}

/** BreadcrumbList com o mesmo trilho das breadcrumbs visíveis do cabeçalho da página. */
export async function BreadcrumbJsonLd({ locale, items }: { locale: string; items: { name: string; path: string }[] }) {
  const t = await getTranslations({ locale, namespace: "Site" });
  return <JsonLd data={breadcrumbJsonLd(locale, t("home"), items)} />;
}
