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
import {
  categoryBySlug,
  productsInCategory,
  tx,
  txOrNull,
} from "@/lib/shop/store";

type Props = {
  params: Promise<{ locale: string; categoria: string }>;
  searchParams: Promise<{ sub?: string; ordem?: string }>;
};

/** Loja Online · categoria: cabeçalho com a cor da área, introdução, subcategorias e grelha. */
export async function generateMetadata({ params }: Props) {
  const { locale, categoria } = await params;
  const c = categoryBySlug(await loadStore(), categoria);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  const { open } = await loadShopSettings();
  return pageMetadata({
    locale,
    path: `/loja-online/${c.slug}`,
    title: `${tx(c.name, locale)} · ${t("meta")}`,
    description: excerpt(txOrNull(c.intro, locale) ?? t("lead")),
    noindex: !open,
  });
}

export default async function CategoriaPage({ params, searchParams }: Props) {
  const { locale, categoria } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const access = await shopAccess();
  if (!access.visible) notFound();
  const store = await loadStore();
  const c = categoryBySlug(store, categoria);
  if (!c) notFound();
  const { sub, ordem } = await searchParams;
  const activeSub = c.subs.some((s) => s.slug === sub) ? sub : undefined;
  const t = await getTranslations("LojaPage");
  const name = tx(c.name, locale);

  return (
    <>
      <PageHero
        area={c.area && c.area !== "a-pal" ? c.area : undefined}
        art={c.icon ?? undefined}
        crumb={name}
        eyebrow={t("title")}
        lead={txOrNull(c.intro, locale) ?? undefined}
        parent={{ href: ROUTES.loja, label: t("crumb") }}
        title={name}
      />
      <ShopBar active={c.slug} />
      <section className="sec shop">
        <div className="container">
          <ShopNotes access={access} />
          <ProductList
            activeSub={activeSub}
            basePath={`${ROUTES.loja}/${c.slug}`}
            ordem={ordem}
            products={productsInCategory(store, c, activeSub)}
            store={store}
            subs={c.subs}
          />
        </div>
      </section>
      <BreadcrumbJsonLd
        items={[
          { name: t("crumb"), path: "/loja-online" },
          { name, path: `/loja-online/${c.slug}` },
        ]}
        locale={locale}
      />
      <PageMotion />
    </>
  );
}
