/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import type { LocalizedText } from "@/data/bilheteira";
import { PageHero } from "@/components/site/PageHero";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { BookingPanel } from "@/components/bilheteira/BookingPanel";
import { SchoolVisitDialog } from "@/components/visitar/SchoolForm";
import { OWN_SHOP, formatDuration, formatPrice, tx } from "@/lib/bilheteira/catalog";
import { getProduct } from "@/lib/bilheteira/catalog.server";
import { sessionLabel } from "@/lib/bilheteira/availability";

/** Produto escolar → índice da atividade no formulário (VisitarPage.school.form.activities). */
const SCHOOL_ACTIVITY: Record<string, number> = {
  "visita-simples-escolas": 0,
  "visita-guiada-escolas": 1,
  "visita-guiada-campo-escolas": 2,
  "visita-guiada-museu-campo-escolas": 4,
  "programa-especial-escolas": 7,
};

type Props = {
  params: Promise<{ locale: string; produto: string }>;
};

/** Produtos lidos da base de dados a cada pedido (o backoffice pode mudá-los). */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { locale, produto } = await params;
  if (!OWN_SHOP) return {};
  const p = await getProduct(produto);
  if (!p) return {};
  const t = await getTranslations({ locale, namespace: "BilheteiraPage" });
  return pageMetadata({
    locale,
    path: `${ROUTES.bilheteira}/${p.slug}`,
    title: `${tx(p.name, locale)} · ${t("meta")}`,
    description: excerpt(...p.description.map((x) => tx(x, locale))),
    image: p.image ? { url: p.image, alt: tx(p.name, locale) } : undefined,
  });
}

/** Dias da semana do produto, por extenso e por ordem (segunda primeiro). */
function weekdayList(days: number[], locale: string): string {
  const lang = locale === "en" ? "en-GB" : "pt-PT";
  const names = [1, 2, 3, 4, 5, 6, 0]
    .filter((d) => days.includes(d))
    .map((d) => new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 29 + d))));
  return new Intl.ListFormat(lang, { style: "long", type: "conjunction" }).format(names);
}

export default async function ProdutoPage({ params }: Props) {
  const { locale, produto } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  if (!OWN_SHOP) notFound();
  const p = await getProduct(produto);
  if (!p) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("BilheteiraPage");
  const name = tx(p.name, locale);
  const list = (items: LocalizedText[]) => items.map((x) => tx(x, locale));
  const school = p.group === "escolas";

  return (
    <>
      <PageHero
        art="/img/ic-bilha-lima.png"
        crumb={name}
        eyebrow={t(`shop.groups.${p.group}`)}
        parent={{ href: ROUTES.bilheteira, label: t("crumb") }}
        title={name}
      />

      <section className="sec">
        <div className="container bk-layout">
          <div className="bk-info">
            <img alt={name} className="bk-img reveal" src={p.image} />
            <div className="prose reveal">
              {list(p.description).map((x) => (
                <p key={x}>{x}</p>
              ))}
            </div>

            {p.highlights.length > 0 && (
              <div className="bk-block reveal">
                <h2 className="bk-h">{t("shop.product.highlights")}</h2>
                <ul className="checks">
                  {list(p.highlights).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bk-block reveal">
              <h2 className="bk-h">{t("shop.product.facts")}</h2>
              <dl className="bk-facts">
                <div>
                  <dt>{t("shop.product.days")}</dt>
                  <dd>{weekdayList(p.weekdays, locale)}</dd>
                </div>
                <div>
                  <dt>{t("shop.product.sessions")}</dt>
                  <dd>{p.sessions.map((s) => sessionLabel(s, locale)).join(" · ")}</dd>
                </div>
                {p.duration && (
                  <div>
                    <dt>{t("shop.product.duration")}</dt>
                    <dd>{formatDuration(p.duration, locale)}</dd>
                  </div>
                )}
                {p.capacity !== null && (
                  <div>
                    <dt>{t("shop.product.capacity")}</dt>
                    <dd>{t("shop.product.capacityN", { n: p.capacity })}</dd>
                  </div>
                )}
              </dl>
            </div>

            {p.details.length > 0 && (
              <div className="bk-block prose reveal">
                <h2 className="bk-h">{t("shop.product.details")}</h2>
                {list(p.details).map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
            )}

            {p.info.length > 0 && (
              <div className="bk-block prose reveal">
                <h2 className="bk-h">{t("shop.product.info")}</h2>
                {list(p.info).map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
            )}

            {p.bring.length > 0 && (
              <div className="bk-block prose reveal">
                <h2 className="bk-h">{t("shop.product.bring")}</h2>
                {list(p.bring).map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
            )}
          </div>

          <aside className="bk-side">
            {school ? (
              <div className="bk">
                <div className="bk-head">
                  <span className="eyebrow">{t("shop.product.schoolEyebrow")}</span>
                  <h3>{t("shop.product.schoolTitle")}</h3>
                </div>
                <div className="bk-body">
                  <span className="bk-label">{t("shop.product.prices")}</span>
                  <ul className="bk-tickets">
                    {p.tickets.map((tk) => (
                      <li key={tk.id}>
                        <div className="bk-tk">
                          <strong>{tx(tk.name, locale)}</strong>
                          {tk.note && <small>{tx(tk.note, locale)}</small>}
                        </div>
                        <span className="bk-price">
                          {formatPrice(tk.priceCents, locale)} <small>{t("shop.product.perStudent")}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="bk-hint">{t("shop.product.schoolText")}</p>
                  <SchoolVisitDialog
                    className="btn btn-az bk-submit"
                    activity={SCHOOL_ACTIVITY[p.slug]}
                    cta={
                      <>
                        {t("shop.product.schoolCta")} <span aria-hidden>→</span>
                      </>
                    }
                  />
                </div>
              </div>
            ) : (
              <BookingPanel product={p} />
            )}
          </aside>
        </div>
      </section>

      <NextPage href={ROUTES.bilheteira} small={t("crumb")} label={t("shop.product.all")} />
      <BreadcrumbJsonLd
        locale={locale}
        items={[
          { name: t("crumb"), path: ROUTES.bilheteira },
          { name, path: `${ROUTES.bilheteira}/${p.slug}` },
        ]}
      />
      <PageMotion />
    </>
  );
}
