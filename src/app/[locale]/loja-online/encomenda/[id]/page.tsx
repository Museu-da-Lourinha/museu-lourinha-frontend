import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { NOINDEX } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { AutoRefresh } from "@/components/bilheteira/AutoRefresh";
import { SITE_V2 } from "@/lib/features";
import { getShopOrderForPage } from "@/lib/shop/orders.server";
import { shippingLines, shopContact } from "@/lib/shop/email.server";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ t?: string; r?: string }>;
};

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Loja.order" });
  return { ...NOINDEX, title: `${t("crumb", { n: "" }).trim()} · ${(await getTranslations({ locale, namespace: "LojaPage" }))("meta")}` };
}

const eur = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale === "en" ? "en-IE" : "pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);

/** Página da encomenda da loja: retorno da ifthenpay e link que o cliente guarda. */
export default async function LojaEncomendaPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { t: token = "", r } = await searchParams;
  if (!hasLocale(routing.locales, locale) || !SITE_V2) notFound();
  setRequestLocale(locale);
  const data = await getShopOrderForPage(id, token);
  if (!data) notFound();
  const { order: o, lines } = data;
  const t = await getTranslations("Loja.order");
  const pending = o.status === "pending" && o.expiresAt > new Date();
  const state =
    o.status === "paid"
      ? o.fulfillment === "enviado"
        ? "shipped"
        : o.fulfillment === "entregue"
          ? "delivered"
          : o.delivery === "envio"
            ? "paid"
            : "paidPickup"
      : pending
        ? r === "cancelado" || r === "erro"
          ? r
          : "pending"
        : "closed";
  const where = o.delivery === "envio" ? shippingLines(o, locale) : [t("pickupWhere")];

  return (
    <>
      <PageHero
        art="/img/ic-concha-grena.png"
        crumb={t("crumb", { n: o.number })}
        eyebrow={t("eyebrow", { n: o.number })}
        parent={{ href: ROUTES.loja, label: t("parent") }}
        title={t(`state.${state}.title`)}
        lead={t(`state.${state}.text`, { email: o.buyerEmail })}
      />
      <section className="sec">
        <div className="container order-page">
          <div className="bk reveal">
            <div className="bk-head">
              <span className="eyebrow">{t("summary")}</span>
              <h3>{t("number", { n: o.number })}</h3>
            </div>
            <div className="bk-body">
              <ul className="bk-tickets">
                {lines.map((l) => (
                  <li key={l.id}>
                    <div className="bk-tk">
                      <strong>
                        {l.qty} × {l.title}
                      </strong>
                    </div>
                    <span className="bk-price">{eur(l.totalCents, locale)}</span>
                  </li>
                ))}
                <li>
                  <div className="bk-tk">
                    <strong>{o.delivery === "envio" ? t("shipping") : t("pickup")}</strong>
                  </div>
                  <span className="bk-price">{o.shippingCents ? eur(o.shippingCents, locale) : t("free")}</span>
                </li>
              </ul>
              <div className="bk-total">
                <span>{t("total")}</span>
                <strong>{eur(o.totalCents, locale)}</strong>
              </div>
              <p className="bk-hint">
                <strong>{o.delivery === "envio" ? t("shipTo") : t("pickup")}:</strong> {where.join(", ")}
              </p>
              {o.trackingCode && (
                <p className="bk-hint">
                  <strong>{t("tracking")}:</strong> {o.trackingCode}
                </p>
              )}
              {o.status === "paid" && o.totalCents > 0 && <p className="bk-hint">{t(invoicingEnabled() ? "invoiceAuto" : "invoice")}</p>}
              {pending && o.paymentUrl && (
                <a className="btn btn-az bk-submit" href={o.paymentUrl}>
                  {t("payNow")}
                </a>
              )}
              {state === "closed" && (
                <Link className="btn btn-az bk-submit" href={ROUTES.loja}>
                  {t("again")}
                </Link>
              )}
              <p className="bk-hint">
                {t("questions")} <a href={`mailto:${shopContact()}`}>{shopContact()}</a>
              </p>
            </div>
          </div>
        </div>
      </section>
      {pending && <AutoRefresh />}
      <PageMotion />
    </>
  );
}
