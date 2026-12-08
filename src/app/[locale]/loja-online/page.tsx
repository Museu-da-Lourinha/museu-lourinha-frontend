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
import { ShopBar } from "@/components/loja/ShopBar";
import { ProductCard } from "@/components/loja/ProductCard";
import {
  SHOP_CATEGORIES,
  SHOP_COLLECTIONS,
  newProducts,
  productsIn,
  tx,
} from "@/data/loja-maquete";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Loja Online · montra (MAQUETE, Fase 0 do docs/PLAN-loja-online.md).
 * Estrutura inspirada na Rijksmuseum Shop: banners grandes, categorias,
 * coleções por área do Museu, novidades e informações de serviço.
 * Continua escondida da navegação (pedido do Museu, 2026-11-02).
 */

/** Banners da montra (na versão final: editados no backoffice › Loja › Montra). */
const BANNERS = ["criancas", "livros", "produtos-locais"];

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  return pageMetadata({
    locale,
    path: "/loja-online",
    title: t("meta"),
    description: excerpt(t("lead")),
  });
}

export default async function LojaPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("LojaPage");
  const l = await getTranslations("Loja");
  const banners = BANNERS.map((slug) =>
    SHOP_CATEGORIES.find((c) => c.slug === slug)!,
  );

  return (
    <>
      <PageHero
        crumb={t("crumb")}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        art="/img/ic-concha-grena.png"
      />
      <ShopBar active="home" />

      <section className="sec shop" id="introducao">
        <div className="container">
          <p className="shopnote reveal">{l("mockNote")}</p>

          <div className="shop-banners">
            {banners.map((c, k) => (
              <Link
                key={c.slug}
                className={`sbanner ${c.area}${k === 0 ? " big" : ""} reveal`}
                href={`${ROUTES.loja}/${c.slug}`}
              >
                <img alt="" src={c.banner} />
                <span className="sb-tx">
                  <span className="sb-title">{tx(c.name, locale)}</span>
                  <span className="sb-sub">
                    {c.subs.map((s) => tx(s.name, locale)).join(" · ")}
                  </span>
                  <span className="btn btn-lm">{l("banner.cta")}</span>
                </span>
              </Link>
            ))}
          </div>

          <ul className="shop-usp reveal">
            {(l.raw("usp") as string[]).map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>

          <div className="shead reveal shop-head">
            <div className="eyebrow">{l("cats.eyebrow")}</div>
            <h2>{l("cats.title")}</h2>
          </div>
          <div className="shop-cats stagger">
            {SHOP_CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                className={`scat ${c.area}`}
                href={`${ROUTES.loja}/${c.slug}`}
              >
                <span className="scat-ic">
                  <img alt="" src={c.icon} />
                </span>
                <span className="scat-name">{tx(c.name, locale)}</span>
                <span className="scat-n">
                  {l("list.count", { n: productsIn(c.slug).length })}
                </span>
              </Link>
            ))}
          </div>

          <div className="shead reveal shop-head">
            <div className="eyebrow">{l("collections.eyebrow")}</div>
            <h2>{l("collections.title")}</h2>
          </div>
          <div className="cards shop-colls">
            {SHOP_COLLECTIONS.map((c) => (
              <Link
                key={c.slug}
                className={`card ${c.area}`}
                href={`${ROUTES.loja}/colecao/${c.slug}`}
              >
                <div className="ph">
                  <img alt="" src={c.image} />
                </div>
                <div className="bd">
                  <h3>{tx(c.name, locale)}</h3>
                  <span className="link-arrow">
                    {l("collections.cta")} <span className="ar">→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="shead reveal shop-head">
            <div className="eyebrow">{l("news.eyebrow")}</div>
            <h2>{l("news.title")}</h2>
          </div>
          <div className="pgrid stagger">
            {newProducts().map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>

          <div className="shop-info reveal" id="informacoes">
            <h2>{l("info.title")}</h2>
            <ul>
              {(l.raw("info.items") as string[]).map((i) => (
                <li key={i}>
                  <a href="#informacoes">
                    {i} <span aria-hidden="true">→</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <NextPage
        href={ROUTES.visitar}
        small={t("next.small")}
        label={t("next.label")}
      />
      <BreadcrumbJsonLd
        locale={locale}
        items={[{ name: t("crumb"), path: "/loja-online" }]}
      />
      <PageMotion />
    </>
  );
}
