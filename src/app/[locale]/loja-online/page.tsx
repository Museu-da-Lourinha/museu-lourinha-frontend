/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Loja Online: só a estrutura de categorias (sem produtos nem preços).
 * Escondida da navegação a pedido do Museu (2026-11-02); a página existe.
 */
const CAT_ICONS = [
  "/img/ic-pegada-azulao.png",
  "/img/ic-amonite-azulao.png",
  "/img/ic-biface-grena.png",
  "/img/ic-anfora-laranja.png",
  "/img/ic-sauropode-azulao.png",
  "/img/ic-roda-fiar-laranja.png",
  "/img/ic-ginkgo-floresta.png",
];

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  return pageMetadata({ locale, path: "/loja-online", title: t("meta"), description: excerpt(t("lead")) });
}

export default async function LojaPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("LojaPage");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-concha-grena.png" />
      <section className="sec" id="introducao">
        <div className="container">
          <div className="shopnote reveal">{t("note")}</div>
          <div className="cats stagger">
            {(t.raw("cats") as [string, string[]][]).map(([name, items], k) => (
              <div key={name} className="cat reveal">
                <img alt="" src={CAT_ICONS[k]} />
                <h3>{name}</h3>
                <div className="items">
                  {items.map((i) => (
                    <span key={i}>{i}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <NextPage href={ROUTES.visitar} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/loja-online" }]} />
      <PageMotion />
    </>
  );
}
