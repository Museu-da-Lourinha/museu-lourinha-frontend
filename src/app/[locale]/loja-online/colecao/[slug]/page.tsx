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
import { SHOP_COLLECTIONS, SHOP_PRODUCTS, tx } from "@/data/loja-maquete";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ ordem?: string }>;
};

/** Loja Online · coleção (MAQUETE): produtos de várias categorias ligados a uma área do Museu. */
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const c = SHOP_COLLECTIONS.find((x) => x.slug === slug);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  return pageMetadata({
    locale,
    path: `/loja-online/colecao/${c.slug}`,
    title: `${tx(c.name, locale)} · ${t("meta")}`,
    description: t("lead"),
  });
}

export default async function ColecaoPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const c = SHOP_COLLECTIONS.find((x) => x.slug === slug);
  if (!c) notFound();
  const { ordem } = await searchParams;
  const t = await getTranslations("LojaPage");
  const l = await getTranslations("Loja.collections");

  return (
    <>
      <PageHero
        area={c.area === "a-pal" ? undefined : c.area}
        art={c.icon}
        crumb={tx(c.name, locale)}
        eyebrow={l("eyebrow")}
        parent={{ href: ROUTES.loja, label: t("crumb") }}
        title={tx(c.name, locale)}
      />
      <ShopBar />
      <section className="sec shop">
        <div className="container">
          <ProductList
            basePath={`${ROUTES.loja}/colecao/${c.slug}`}
            ordem={ordem}
            products={SHOP_PRODUCTS.filter((p) => p.collection === c.slug)}
          />
        </div>
      </section>
      <PageMotion />
    </>
  );
}
