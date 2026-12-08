import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { PageMotion } from "@/components/site/SiteMotion";
import { pageMetadata } from "@/lib/seo";
import { ShopBar } from "@/components/loja/ShopBar";
import { ProductCard, mockPrice } from "@/components/loja/ProductCard";
import { ProductBuy, ProductGallery } from "@/components/loja/ProductBuy";
import {
  SHOP_COLLECTIONS,
  categoryBySlug,
  productBySlug,
  relatedTo,
  tx,
} from "@/data/loja-maquete";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

/**
 * Loja Online · produto (MAQUETE). Como na Rijksmuseum Shop: galeria com miniaturas,
 * nome, stock, preço, compra, garantias, características, descrição e relacionados.
 */
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const p = productBySlug(slug);
  if (!p) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  return pageMetadata({
    locale,
    path: `/loja-online/produto/${p.slug}`,
    title: `${tx(p.name, locale)} · ${t("meta")}`,
    description: t("lead"),
  });
}

export default async function ProdutoPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const p = productBySlug(slug);
  if (!p) notFound();
  const cat = categoryBySlug(p.cat)!;
  const sub = cat.subs.find((s) => s.slug === p.sub);
  const coll = SHOP_COLLECTIONS.find((c) => c.slug === p.collection);
  const t = await getTranslations("Loja");
  const lp = await getTranslations("LojaPage");
  const site = await getTranslations("Site");

  return (
    <>
      <div className="pdp-top" />
      <ShopBar active={cat.slug} />
      <section className={`sec shop pdp ${p.area}`}>
        <div className="container">
          <nav aria-label="Breadcrumb" className="crumbs dark">
            <Link href="/">{site("home")}</Link>
            <span>/</span>
            <Link href={ROUTES.loja}>{lp("crumb")}</Link>
            <span>/</span>
            <Link href={`${ROUTES.loja}/${cat.slug}`}>
              {tx(cat.name, locale)}
            </Link>
            <span>/</span>
            <span>{tx(p.name, locale)}</span>
          </nav>

          <p className="shopnote">{t("mockNote")}</p>

          <div className="pdp-grid">
            <ProductGallery
              images={[
                { src: p.icon },
                { src: coll?.icon ?? p.icon },
                { src: cat.banner, photo: true },
              ]}
              label={t("product.thumbs")}
            />

            <div className="pdp-info">
              <Link
                className="pdp-cat"
                href={`${ROUTES.loja}/${cat.slug}${sub ? `?sub=${sub.slug}` : ""}`}
              >
                {tx(cat.name, locale)}
                {sub && ` · ${tx(sub.name, locale)}`}
              </Link>
              <h1>{tx(p.name, locale)}</h1>
              <p className={`pdp-stock${p.soldOut ? " out" : ""}`}>
                <i aria-hidden="true" />
                {p.soldOut ? t("product.soldOut") : t("product.inStock")}
              </p>
              <p className="pdp-price">
                {p.onSale && <s>{mockPrice(locale)}</s>}
                {mockPrice(locale)}
              </p>
              <ProductBuy sizes={p.sizes} soldOut={p.soldOut} />
              <ul className="checks pdp-usp">
                {(t.raw("usp") as string[]).map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pdp-more">
            <div className="pdp-desc prose">
              <h2 className="pdp-h">{t("product.description")}</h2>
              <p>{t("product.descPlaceholder")}</p>
              {coll && (
                <Link
                  className="link-arrow"
                  href={`${ROUTES.loja}/colecao/${coll.slug}`}
                >
                  {t("product.collectionLink", { name: tx(coll.name, locale) })}{" "}
                  <span className="ar">→</span>
                </Link>
              )}
            </div>
            <div>
              <h2 className="pdp-h">{t("product.specs")}</h2>
              <dl className="pdp-specs">
                <dt>{t("product.ref")}</dt>
                <dd>—</dd>
                <dt>{t("product.category")}</dt>
                <dd>{tx(cat.name, locale)}</dd>
                {coll && (
                  <>
                    <dt>{t("product.collection")}</dt>
                    <dd>{tx(coll.name, locale)}</dd>
                  </>
                )}
                {p.sizes && (
                  <>
                    <dt>{t("product.size")}</dt>
                    <dd>{p.sizes.join(" · ")}</dd>
                  </>
                )}
              </dl>
            </div>
          </div>

          <div className="shead reveal shop-head">
            <h2>{t("product.related")}</h2>
          </div>
          <div className="pgrid stagger">
            {relatedTo(p).map((r) => (
              <ProductCard key={r.slug} p={r} />
            ))}
          </div>
        </div>
      </section>
      <PageMotion />
    </>
  );
}
