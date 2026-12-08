import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { pageMetadata } from "@/lib/seo";
import { ShopBar } from "@/components/loja/ShopBar";
import { ProductList } from "@/components/loja/ProductList";
import { categoryBySlug, productsIn, tx } from "@/data/loja-maquete";

type Props = {
  params: Promise<{ locale: string; categoria: string }>;
  searchParams: Promise<{ sub?: string; ordem?: string }>;
};

/** Loja Online · categoria (MAQUETE): banner com a cor da área, subcategorias e grelha. */
export async function generateMetadata({ params }: Props) {
  const { locale, categoria } = await params;
  const c = categoryBySlug(categoria);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  return pageMetadata({
    locale,
    path: `/loja-online/${c.slug}`,
    title: `${tx(c.name, locale)} · ${t("meta")}`,
    description: t("lead"),
  });
}

export default async function CategoriaPage({ params, searchParams }: Props) {
  const { locale, categoria } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const c = categoryBySlug(categoria);
  if (!c) notFound();
  const { sub, ordem } = await searchParams;
  const activeSub = c.subs.some((s) => s.slug === sub) ? sub : undefined;
  const t = await getTranslations("LojaPage");

  return (
    <>
      <PageHero
        area={c.area === "a-pal" ? undefined : c.area}
        art={c.icon}
        crumb={tx(c.name, locale)}
        eyebrow={t("title")}
        lead={c.subs.map((s) => tx(s.name, locale)).join(" · ")}
        parent={{ href: ROUTES.loja, label: t("crumb") }}
        title={tx(c.name, locale)}
      />
      <ShopBar active={c.slug} />
      <section className="sec shop">
        <div className="container">
          <ProductList
            activeSub={activeSub}
            basePath={`${ROUTES.loja}/${c.slug}`}
            ordem={ordem}
            products={productsIn(c.slug, activeSub)}
            subs={c.subs}
          />
        </div>
      </section>
      <PageMotion />
    </>
  );
}
