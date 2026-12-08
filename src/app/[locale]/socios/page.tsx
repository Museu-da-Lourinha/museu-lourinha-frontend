import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { NOINDEX } from "@/lib/seo";
import { getDb } from "@/lib/db";
import { memberQuotas } from "@/lib/db/schema";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { LoginForm } from "@/components/socios/LoginForm";
import { currentMember } from "@/lib/socios/session";
import { logout, payQuota } from "@/lib/socios/actions";
import { TIER_PRICE, currentYear } from "@/lib/socios/tiers";
import { formatPrice } from "@/lib/bilheteira/catalog";

/** "Ana Margarida Sousa" → "Ana Sousa". */
const shortName = (n: string) => {
  const p = n.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0];
};

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ pagamento?: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SociosPage" });
  return { ...NOINDEX, title: t("meta") };
}

/** Área de sócio: entrar (link por email) ou, com sessão, quotas, histórico e dados. */
export default async function SociosPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { pagamento } = await searchParams;
  const t = await getTranslations("SociosPage");
  const m = await currentMember();

  if (!m)
    return (
      <>
        <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-pegada-lima.png" artSmall />
        <section className="sec">
          <div className="container socio-narrow">
            {pagamento === "ok" && (
              <p className="socio-msg ok" role="status">
                {t("dash.payOk")}
              </p>
            )}
            <div className="bk reveal">
              <div className="bk-head">
                <span className="eyebrow">{t("eyebrow")}</span>
                <h3>{t("login.title")}</h3>
              </div>
              <div className="bk-body">
                <p className="socio-lead">{t("login.text")}</p>
                <LoginForm />
                <p className="socio-foot">
                  {t("login.notMember")} <Link href={`${ROUTES.guardioes}#formas-de-apoio`}>{t("login.join")}</Link>
                </p>
              </div>
            </div>
          </div>
        </section>
        <PageMotion />
      </>
    );

  const year = currentYear();
  const quotas = await getDb().select().from(memberQuotas).where(and(eq(memberQuotas.memberId, m.id), eq(memberQuotas.status, "paga"))).orderBy(desc(memberQuotas.year));
  const thisYear = quotas.find((q) => q.year === year);
  const price = TIER_PRICE[m.tier];
  const lang = locale === "en" ? "en-GB" : "pt-PT";
  const fmtDate = (d: string) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const banner = pagamento === "ok" ? "payOk" : pagamento === "erro" ? "payErr" : pagamento === "cancelado" ? "payCancel" : pagamento === "falhou" ? "payFailed" : null;
  const address = [m.address, [m.postalCode, m.city].filter(Boolean).join(" ")].filter(Boolean).join("\n");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={m.number ? t("dash.number", { number: m.number }) : t("dash.noNumber")} title={t("dash.hello", { name: shortName(m.name) })} lead={t("lead")} art="/img/ic-pegada-lima.png" artSmall />
      <section className="sec">
        <div className="container">
          {banner && (
            <p className={`socio-msg ${banner === "payOk" ? "ok" : "bad"}`} role="status">
              {t(`dash.${banner}`)}
            </p>
          )}
          <div className="socio-grid">
            <div className="socio-main">
              <div className="bk reveal" id="quota">
                <div className="bk-head">
                  <span className="eyebrow">{t(`dash.tiers.${m.tier}`)}</span>
                  <h3>{t("dash.quotaTitle", { year })}</h3>
                </div>
                <div className="bk-body">
                  {m.status === "inativo" ? (
                    <p className="socio-lead">{t("dash.inactive")}</p>
                  ) : thisYear ? (
                    <p className="socio-quota paid">
                      <span aria-hidden="true">✓</span> {t("dash.quotaPaid", { date: fmtDate(thisYear.paidOn) })}
                    </p>
                  ) : price ? (
                    <>
                      <p className="socio-quota due">{t("dash.quotaDue", { amount: formatPrice(price, locale) })}</p>
                      <p className="socio-lead">{m.status === "pendente" ? t("dash.pendingText", { year }) : t("dash.quotaDueText")}</p>
                      <form action={payQuota.bind(null, locale)}>
                        <button className="btn btn-az" type="submit">
                          {t("dash.pay")}
                        </button>
                      </form>
                    </>
                  ) : (
                    <p className="socio-lead">{t("dash.quotaFree")}</p>
                  )}
                </div>
              </div>

              <div className="socio-block reveal">
                <h2 className="socio-h">{t("dash.historyTitle")}</h2>
                {quotas.length ? (
                  <div className="socio-table-wrap">
                    <table className="socio-table">
                      <thead>
                        <tr>
                          <th>{t("dash.year")}</th>
                          <th>{t("dash.amount")}</th>
                          <th>{t("dash.paidOn")}</th>
                          <th>{t("dash.method")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {quotas.map((q) => (
                          <tr key={q.id}>
                            <td>{q.year}</td>
                            <td>{formatPrice(q.amountCents, locale)}</td>
                            <td>{fmtDate(q.paidOn)}</td>
                            <td>{t.has(`dash.methods.${q.method}`) ? t(`dash.methods.${q.method}`) : q.method}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="socio-lead">{t("dash.none")}</p>
                )}
              </div>
            </div>

            <aside className="socio-side reveal">
              <h2 className="socio-h">{t("dash.dataTitle")}</h2>
              <dl className="socio-dl">
                <dt>{t("dash.tier")}</dt>
                <dd>{t(`dash.tiers.${m.tier}`)}</dd>
                <dt>{t("dash.status")}</dt>
                <dd>{t(`dash.statusLabels.${m.status}`)}</dd>
                {m.joinedOn && (
                  <>
                    <dt>{t("dash.since")}</dt>
                    <dd>{fmtDate(m.joinedOn)}</dd>
                  </>
                )}
                <dt>{t("dash.name")}</dt>
                <dd>{m.name}</dd>
                {m.email && (
                  <>
                    <dt>{t("dash.email")}</dt>
                    <dd>{m.email}</dd>
                  </>
                )}
                {m.phone && (
                  <>
                    <dt>{t("dash.phone")}</dt>
                    <dd>{m.phone}</dd>
                  </>
                )}
                {address && (
                  <>
                    <dt>{t("dash.address")}</dt>
                    <dd style={{ whiteSpace: "pre-line" }}>{address}</dd>
                  </>
                )}
                {m.nif && (
                  <>
                    <dt>{t("dash.nif")}</dt>
                    <dd>{m.nif}</dd>
                  </>
                )}
                {m.family?.length ? (
                  <>
                    <dt>{t("dash.family")}</dt>
                    <dd>
                      {m.family.map((p) => (
                        <div key={p.name}>{p.name}</div>
                      ))}
                    </dd>
                  </>
                ) : null}
              </dl>
              <p className="socio-foot">
                {t("dash.change")} <a href="mailto:geral@museulourinha.org">geral@museulourinha.org</a>
              </p>
              <form action={logout.bind(null, locale)}>
                <button className="btn btn-ol" type="submit">
                  {t("dash.logout")}
                </button>
              </form>
            </aside>
          </div>
        </div>
      </section>
      <PageMotion />
    </>
  );
}
