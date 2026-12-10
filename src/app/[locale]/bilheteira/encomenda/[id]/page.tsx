import { getTranslations, setRequestLocale } from "next-intl/server";
import { NOINDEX } from "@/lib/seo";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { AutoRefresh } from "@/components/bilheteira/AutoRefresh";
import { OWN_SHOP, formatPrice } from "@/lib/bilheteira/catalog";
import { getOrderForPage } from "@/lib/bilheteira/orders.server";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";
import { qrSvg } from "@/lib/bilheteira/qr";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ t?: string; r?: string }>;
};

export const dynamic = "force-dynamic";
export const metadata = NOINDEX;

/** Página da encomenda: retorno da ifthenpay e link que o comprador guarda. */
export default async function EncomendaPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { t: token = "", r } = await searchParams;
  if (!hasLocale(routing.locales, locale) || !OWN_SHOP) notFound();
  setRequestLocale(locale);
  const data = await getOrderForPage(id, token);
  if (!data) notFound();
  const { order, lines, tickets } = data;
  const t = await getTranslations("BilheteiraPage.shop.order");
  const qrs = await Promise.all(tickets.map((tk) => qrSvg(tk.code)));
  const lineName = (id: string) => lines.find((l) => l.id === id)?.ticketName ?? "";

  const pending = order.status === "pending";
  const state = order.status === "paid" ? "paid" : pending ? (r === "cancelado" || r === "erro" ? r : "pending") : "closed";
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${order.visitDate}T00:00:00Z`));

  return (
    <>
      <PageHero
        art="/img/ic-bilha-lima.png"
        crumb={t("crumb", { n: order.number })}
        eyebrow={t("eyebrow", { n: order.number })}
        parent={{ href: ROUTES.bilheteira, label: t("parent") }}
        title={t(`state.${state}.title`)}
        lead={t(`state.${state}.text`, { email: order.buyerEmail })}
      />
      <section className="sec">
        <div className="container order-page">
          <div className="bk reveal">
            <div className="bk-head">
              <span className="eyebrow">{t("summary")}</span>
              <h3>{order.productName}</h3>
            </div>
            <div className="bk-body">
              <p className="bk-when">
                {date} · {order.sessionStart}
              </p>
              <ul className="bk-tickets">
                {lines.map((l) => (
                  <li key={l.id}>
                    <div className="bk-tk">
                      <strong>
                        {l.qty} × {l.ticketName}
                      </strong>
                    </div>
                    <span className="bk-price">{formatPrice(l.totalCents, locale)}</span>
                  </li>
                ))}
              </ul>
              <div className="bk-total">
                <span>{t("total")}</span>
                <strong>{formatPrice(order.totalCents, locale)}</strong>
              </div>

              {pending && order.paymentUrl && (
                <a className="btn btn-az bk-submit" href={order.paymentUrl}>
                  {t("payNow")}
                </a>
              )}
              {state === "paid" && tickets.length > 0 && (
                <div className="order-tickets">
                  <span className="bk-label">{t("tickets")}</span>
                  <ul>
                    {tickets.map((tk, i) => (
                      <li key={tk.id}>
                        {/* SVG gerado no servidor a partir do código do bilhete */}
                        <span aria-hidden className="order-qr" dangerouslySetInnerHTML={{ __html: qrs[i] }} />
                        <small>{lineName(tk.orderLineId)}</small>
                        <code>{tk.code}</code>
                      </li>
                    ))}
                  </ul>
                  <p className="bk-hint">{t("ticketsHint")}</p>
                  {order.totalCents > 0 && <p className="bk-hint">{t(invoicingEnabled() ? "invoiceAuto" : "invoice")}</p>}
                </div>
              )}
              {state === "closed" && (
                <Link className="btn btn-az bk-submit" href={ROUTES.bilheteira}>
                  {t("again")}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
      {pending && <AutoRefresh />}
      <PageMotion />
    </>
  );
}
