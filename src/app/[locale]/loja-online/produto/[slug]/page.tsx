import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd, JsonLd } from "@/components/site/JsonLd";
import { absUrl, excerpt, pageMetadata, SITE_NAME } from "@/lib/seo";
import { ShopBar } from "@/components/loja/ShopBar";
import { ProductCard } from "@/components/loja/ProductCard";
import { ProductBuy, ProductGallery } from "@/components/loja/ProductBuy";
import { ShopNotes } from "@/components/loja/ShopState";
import {
  loadShopSettings,
  loadStore,
  shopAccess,
} from "@/lib/shop/store.server";
import {
  eurFmt,
  mainCategoryOf,
  priceOf,
  relatedTo,
  soldOut,
  todayLisbon,
  tx,
  txOrNull,
} from "@/lib/shop/store";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

/**
 * Loja Online · produto. Como na Rijksmuseum Shop: galeria com miniaturas,
 * nome, stock, preço, compra, garantias, características, descrição e relacionados.
 */
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const p = (await loadStore()).products.find((x) => x.slug === slug);
  if (!p) return {};
  const t = await getTranslations({ locale, namespace: "LojaPage" });
  const { open } = await loadShopSettings();
  return pageMetadata({
    locale,
    path: `/loja-online/produto/${p.slug}`,
    title: `${tx(p.name, locale)} · ${t("meta")}`,
    description: excerpt(
      txOrNull(p.desc, locale) ?? txOrNull(p.subtitle, locale) ?? t("lead"),
    ),
    image: p.images[0]
      ? { url: p.images[0], alt: tx(p.name, locale) }
      : undefined,
    noindex: !open,
  });
}

export default async function ProdutoPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const access = await shopAccess();
  if (!access.visible) notFound();
  const store = await loadStore();
  const p = store.products.find((x) => x.slug === slug);
  if (!p) notFound();
  const where = mainCategoryOf(store, p);
  const cat = where?.main;
  const sub = where?.sub;
  const coll = store.collections.filter((c) => c.id in p.colls)[0];
  const today = todayLisbon();
  const price = priceOf(p, today);
  const out = soldOut(p);
  const t = await getTranslations("Loja");
  const lp = await getTranslations("LojaPage");
  const site = await getTranslations("Site");
  const name = tx(p.name, locale);
  const subtitle = txOrNull(p.subtitle, locale);
  const desc = txOrNull(p.desc, locale);
  const related = relatedTo(store, p);
  const images = p.images.length
    ? p.images.map((src) => ({ src, photo: true }))
    : [{ src: cat?.icon ?? "/img/ic-concha-grena.png" }];
  const specs = p.specs.map((s) => ({
    k: (locale === "en" && s.kEn) || s.kPt,
    v: (locale === "en" && s.vEn) || s.vPt,
  }));

  return (
    <>
      <div className="pdp-top" />
      <ShopBar active={cat?.slug} />
      <section className={`sec shop pdp ${cat?.area ?? "a-pal"}`}>
        <div className="container">
          <nav aria-label="Breadcrumb" className="crumbs dark">
            <Link href="/">{site("home")}</Link>
            <span>/</span>
            <Link href={ROUTES.loja}>{lp("crumb")}</Link>
            {cat && (
              <>
                <span>/</span>
                <Link href={`${ROUTES.loja}/${cat.slug}`}>
                  {tx(cat.name, locale)}
                </Link>
              </>
            )}
            <span>/</span>
            <span>{name}</span>
          </nav>

          <ShopNotes access={access} />

          <div className="pdp-grid">
            <ProductGallery
              alt={name}
              images={images}
              label={t("product.thumbs")}
            />

            <div className="pdp-info">
              {cat && (
                <Link
                  className="pdp-cat"
                  href={`${ROUTES.loja}/${cat.slug}${sub ? `?sub=${sub.slug}` : ""}`}
                >
                  {tx(cat.name, locale)}
                  {sub && ` · ${tx(sub.name, locale)}`}
                </Link>
              )}
              <h1>{name}</h1>
              {subtitle && <p className="pdp-subtitle">{subtitle}</p>}
              <p className={`pdp-stock${out ? " out" : ""}`}>
                <i aria-hidden="true" />
                {out ? t("product.soldOut") : t("product.inStock")}
              </p>
              <p className="pdp-price">
                {price.was != null && <s>{eurFmt(price.was, locale)}</s>}
                {eurFmt(price.now, locale)}
              </p>
              <ProductBuy
                options={p.variants.map((v) => ({
                  id: v.id,
                  label: tx(v.name, locale),
                  stock: v.stock,
                }))}
                stock={p.stock}
              />
              {(p.pickupOnly || p.alcohol) && (
                <ul className="pdp-flags">
                  {p.pickupOnly && <li>{t("product.pickupOnly")}</li>}
                  {p.alcohol && <li>{t("product.alcohol")}</li>}
                </ul>
              )}
              <ul className="checks pdp-usp">
                {(t.raw("usp") as string[]).map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pdp-more">
            <div className="pdp-desc prose">
              {desc && (
                <>
                  <h2 className="pdp-h">{t("product.description")}</h2>
                  {desc.split(/\n\s*\n/).map((para, k) => (
                    <p key={k}>{para}</p>
                  ))}
                </>
              )}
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
                {p.sku && (
                  <>
                    <dt>{t("product.ref")}</dt>
                    <dd>{p.sku}</dd>
                  </>
                )}
                {p.ean && (
                  <>
                    <dt>{t("product.ean")}</dt>
                    <dd>{p.ean}</dd>
                  </>
                )}
                {cat && (
                  <>
                    <dt>{t("product.category")}</dt>
                    <dd>{tx(cat.name, locale)}</dd>
                  </>
                )}
                {coll && (
                  <>
                    <dt>{t("product.collection")}</dt>
                    <dd>{tx(coll.name, locale)}</dd>
                  </>
                )}
                {specs.map((s, k) => (
                  <div className="pdp-spec" key={k}>
                    <dt>{s.k}</dt>
                    <dd>{s.v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {related.length > 0 && (
            <>
              <div className="shead reveal shop-head">
                <h2>{t("product.related")}</h2>
              </div>
              <div className="pgrid stagger">
                {related.map((r) => (
                  <ProductCard key={r.id} p={r} store={store} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name,
          ...(desc ? { description: excerpt(desc) } : {}),
          ...(p.images.length ? { image: p.images } : {}),
          ...(p.sku ? { sku: p.sku } : {}),
          ...(p.ean && /^\d{8,14}$/.test(p.ean) ? { gtin: p.ean } : {}),
          brand: { "@type": "Brand", name: SITE_NAME },
          offers: {
            "@type": "Offer",
            url: absUrl(locale, `/loja-online/produto/${p.slug}`),
            priceCurrency: "EUR",
            price: (price.now / 100).toFixed(2),
            availability: out
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          },
        }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: lp("crumb"), path: "/loja-online" },
          ...(cat
            ? [{ name: tx(cat.name, locale), path: `/loja-online/${cat.slug}` }]
            : []),
          { name, path: `/loja-online/produto/${p.slug}` },
        ]}
        locale={locale}
      />
      <PageMotion />
    </>
  );
}
