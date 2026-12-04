/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { RegiondoWidget, type BookingTab } from "@/components/bilheteira/RegiondoWidget";
import { ShopTabs, type ShopTab } from "@/components/bilheteira/ShopTabs";
import { OWN_SHOP, formatDuration, formatPrice, fromPrice, tx } from "@/lib/bilheteira/catalog";
import { productsIn } from "@/lib/bilheteira/catalog.server";
import type { BookingGroup } from "@/data/bilheteira";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Widget do catálogo de produtos do Museu no Regiondo. Os separadores filtram
 * pelas tags da conta: Escolas (26994), Público em geral (27012) e
 * Programas - Público em geral (35912) — ver messages → BilheteiraPage.tabs.
 */
const REGIONDO_WIDGET_ID = "30b7ab0a-e819-47f7-8c2c-46880c9c64d8";

const CARD_IMGS = [
  "/img/assets/visitar/planear-visita/visita-livre.jpg",
  "/img/visitar-guiada-museu.jpg",
  "/img/assets/visitar/planear-visita/visita-guiada-campo.jpg",
  "/img/assets/visitar/planear-visita/workshop-paleontologia.jpg",
];

/** Cartões da bilheteira própria, por separador (Público em geral / Escolas). */
async function shopTabs(locale: string, t: Awaited<ReturnType<typeof getTranslations<"BilheteiraPage">>>): Promise<ShopTab[]> {
  const groups = ["publico", "escolas"] as BookingGroup[];
  const lists = await Promise.all(groups.map((g) => productsIn(g)));
  return groups.map((group, gi) => ({
    key: group,
    label: t(`shop.groups.${group}`),
    intro: group === "escolas" ? t("shop.schoolsIntro") : undefined,
    cards: lists[gi].map((p) => {
      const price = fromPrice(p);
      const meta = [price ? t("shop.from", { price: formatPrice(price, locale) }) : t("shop.free")];
      if (p.duration) meta.push(t("shop.duration", { d: formatDuration(p.duration, locale) }));
      return {
        slug: p.slug,
        href: `${ROUTES.bilheteira}/${p.slug}`,
        name: tx(p.name, locale),
        image: p.image,
        text: shortText(tx(p.description[0], locale)),
        meta,
        cta: group === "escolas" ? t("shop.ctaSchool") : t("shop.cta"),
      };
    }),
  }));
}

/** Resumo do cartão: até ~150 caracteres, cortado numa palavra inteira (nunca a meio). */
function shortText(text: string, max = 150): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.\-–]+$/, "") + "…";
}

/** Com a bilheteira própria, os produtos vêm da base de dados (editados no backoffice). */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "BilheteiraPage" });
  return pageMetadata({ locale, path: "/bilheteira", title: t("meta"), description: excerpt((await getTranslations({ locale, namespace: "HomePage" }))("visit.cards.bilheteira.text")) });
}

export default async function BilheteiraPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("BilheteiraPage");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} art="/img/ic-bilha-lima.png" />

      <section className="sec" id="introducao">
        <div className="container">
          <div className="reveal" style={{ marginTop: 40 }}>
            {OWN_SHOP ? (
              <ShopTabs tabs={await shopTabs(locale, t)} />
            ) : (
              <RegiondoWidget widgetId={REGIONDO_WIDGET_ID} tabs={t.raw("tabs") as BookingTab[]} />
            )}
          </div>
          <div className="shead reveal" style={{ marginTop: 80 }}>
            <div className="eyebrow">{t("types.eyebrow")}</div>
            <h2>{t("types.title")}</h2>
          </div>
          <div className="vgrid">
            {(t.raw("types.cards") as [string, string, string][]).map(([title, text, alt], k) => (
              <Link key={title} className="vcard reveal" href={`${ROUTES.visitar}#planear-visita`}>
                <div className="ph curtain">
                  <img alt={alt} src={CARD_IMGS[k]} />
                </div>
                <h3>
                  {title} <span className="ar">→</span>
                </h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
          <div className="contacts reveal" style={{ marginTop: 50 }}>
            <a href="tel:+351261414003">+351 261 414 003</a>
            <a href="mailto:reservas@museulourinha.org">reservas@museulourinha.org</a>
          </div>
        </div>
      </section>

      <NextPage href={ROUTES.visitar} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/bilheteira" }]} />
      <PageMotion />
    </>
  );
}
