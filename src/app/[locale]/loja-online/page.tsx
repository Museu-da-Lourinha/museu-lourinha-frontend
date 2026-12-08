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
import { ShopClosed, ShopNotes } from "@/components/loja/ShopState";
import {
  loadShopSettings,
  loadStore,
  shopAccess,
} from "@/lib/shop/store.server";
import {
  newProducts,
  productsInCategory,
  todayLisbon,
  tx,
} from "@/lib/shop/store";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Loja Online · montra (docs/PLAN-loja-online.md). Estrutura inspirada na
 * Rijksmuseum Shop: banners, categorias, coleções, novidades e informações.
 * Tudo vem do backoffice (Loja Online). Fechada: o público vê "em breve".
 */
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  const { open } = await loadShopSettings();
  return pageMetadata({
    locale,
    path: "/loja-online",
    title: t("meta"),
    description: excerpt(t("lead")),
    noindex: !open,
  });
}

export default async function LojaPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const access = await shopAccess();
  if (!access.visible) return <ShopClosed />;

  const t = await getTranslations("LojaPage");
  const l = await getTranslations("Loja");
  const store = await loadStore();
  const today = todayLisbon();
  // Banners: as categorias principais com banner, pela ordem do backoffice (Fase 4: banners próprios na Montra).
  const banners = store.categories.filter((c) => c.banner).slice(0, 3);
  const news = newProducts(store, today);

  return (
    <>
      <PageHero
        art="/img/ic-concha-grena.png"
        crumb={t("crumb")}
        eyebrow={t("eyebrow")}
        lead={t("lead")}
        title={t("title")}
      />
      <ShopBar active="home" />

      <section className="sec shop" id="introducao">
        <div className="container">
          <ShopNotes access={access} />

          {banners.length > 0 && (
            <div className="shop-banners">
              {banners.map((c, k) => (
                <Link
                  key={c.slug}
                  className={`sbanner ${c.area ?? "a-pal"}${k === 0 ? " big" : ""} reveal`}
                  href={`${ROUTES.loja}/${c.slug}`}
                >
                  <img alt="" src={c.banner!} />
                  <span className="sb-tx">
                    <span className="sb-title">{tx(c.name, locale)}</span>
                    {c.subs.length > 0 && (
                      <span className="sb-sub">
                        {c.subs.map((s) => tx(s.name, locale)).join(" · ")}
                      </span>
                    )}
                    <span className="btn btn-lm">{l("banner.cta")}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}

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
            {store.categories.map((c) => (
              <Link
                key={c.slug}
                className={`scat ${c.area ?? "a-pal"}`}
                href={`${ROUTES.loja}/${c.slug}`}
              >
                <span className="scat-ic">
                  {c.icon && <img alt="" src={c.icon} />}
                </span>
                <span className="scat-name">{tx(c.name, locale)}</span>
                <span className="scat-n">
                  {l("list.count", { n: productsInCategory(store, c).length })}
                </span>
              </Link>
            ))}
          </div>

          {store.collections.length > 0 && (
            <>
              <div className="shead reveal shop-head">
                <div className="eyebrow">{l("collections.eyebrow")}</div>
                <h2>{l("collections.title")}</h2>
              </div>
              <div className="cards shop-colls">
                {store.collections.map((c) => (
                  <Link
                    key={c.slug}
                    className={`card ${c.area ?? "a-pal"}`}
                    href={`${ROUTES.loja}/colecao/${c.slug}`}
                  >
                    <div className="ph">
                      {c.image && <img alt="" src={c.image} />}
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
            </>
          )}

          <div className="shead reveal shop-head">
            <div className="eyebrow">{l("news.eyebrow")}</div>
            <h2>{l("news.title")}</h2>
          </div>
          {news.length ? (
            <div className="pgrid stagger">
              {news.map((p) => (
                <ProductCard key={p.id} p={p} store={store} />
              ))}
            </div>
          ) : (
            <p className="shop-empty reveal">{l("empty")}</p>
          )}

          <div className="shop-info reveal" id="informacoes">
            <h2>{l("info.title")}</h2>
            <ul>
              {(l.raw("info.items") as string[]).map((i) => (
                <li key={i}>
                  <span>{i}</span>
                </li>
              ))}
            </ul>
            <p className="shop-info-soon">{l("info.soon")}</p>
          </div>
        </div>
      </section>

      <NextPage
        href={ROUTES.visitar}
        label={t("next.label")}
        small={t("next.small")}
      />
      <BreadcrumbJsonLd
        items={[{ name: t("crumb"), path: "/loja-online" }]}
        locale={locale}
      />
      <PageMotion />
    </>
  );
}
