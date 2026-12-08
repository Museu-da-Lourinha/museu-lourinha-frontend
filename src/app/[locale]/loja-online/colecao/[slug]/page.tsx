import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { ShopBar } from "@/components/loja/ShopBar";
import { ProductList } from "@/components/loja/ProductList";
import { ShopNotes } from "@/components/loja/ShopState";
import {
  loadShopSettings,
  loadStore,
  shopAccess,
} from "@/lib/shop/store.server";
import { productsInCollection, tx, txOrNull } from "@/lib/shop/store";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ ordem?: string }>;
};

/** Loja Online · coleção: produtos de várias categorias, pela ordem do backoffice. */
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const c = (await loadStore()).collections.find((x) => x.slug === slug);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  const { open } = await loadShopSettings();
  return pageMetadata({
    locale,
    path: `/loja-online/colecao/${c.slug}`,
    title: `${tx(c.name, locale)} · ${t("meta")}`,
    description: excerpt(txOrNull(c.desc, locale) ?? t("lead")),
    noindex: !open,
  });
}

export default async function ColecaoPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const access = await shopAccess();
  if (!access.visible) notFound();
  const store = await loadStore();
  const c = store.collections.find((x) => x.slug === slug);
  if (!c) notFound();
  const { ordem } = await searchParams;
  const t = await getTranslations("LojaPage");
  const l = await getTranslations("Loja.collections");
  const name = tx(c.name, locale);

  return (
    <>
      <PageHero
        area={c.area && c.area !== "a-pal" ? c.area : undefined}
        art={c.icon ?? undefined}
        crumb={name}
        eyebrow={l("eyebrow")}
        lead={txOrNull(c.desc, locale) ?? undefined}
        parent={{ href: ROUTES.loja, label: t("crumb") }}
        title={name}
      />
      <ShopBar />
      <section className="sec shop">
        <div className="container">
          <ShopNotes access={access} />
          <ProductList
            basePath={`${ROUTES.loja}/colecao/${c.slug}`}
            keepOrder
            ordem={ordem}
            products={productsInCollection(store, c.id)}
            store={store}
          />
        </div>
      </section>
      <BreadcrumbJsonLd
        items={[
          { name: t("crumb"), path: "/loja-online" },
          { name, path: `/loja-online/colecao/${c.slug}` },
        ]}
        locale={locale}
      />
      <PageMotion />
    </>
  );
}
