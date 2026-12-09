/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { SITE_V2 } from "@/lib/features";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
};

const SECTIONS = ["ser-guardiao", "formas-de-apoio", "junte-se-aos-guardioes"];

/**
 * Individual, Jovem e Família: inscrição e pagamento online (/socios/aderir).
 * Mecenas/Empresas: valor combinado com o Museu, por email (assunto em PT: é o Museu que o lê).
 */
const PRICE_LINKS = SITE_V2
  ? [
      "/socios/aderir?modalidade=individual",
      "/socios/aderir?modalidade=jovem",
      "/socios/aderir?modalidade=familia",
      "mailto:geral@museulourinha.org?subject=Apoio%20Mecenas%2FEmpresas",
    ]
  : [
      // Sem o site v2 (sem pagamentos online): pedido por email, como no protótipo.
      "mailto:geral@museulourinha.org?subject=Quotas%20de%20associa%C3%A7%C3%A3o%3A%20Individual",
      "mailto:geral@museulourinha.org?subject=Quotas%20de%20associa%C3%A7%C3%A3o%3A%20Jovem%2FEstudante",
      "mailto:geral@museulourinha.org?subject=Quotas%20de%20associa%C3%A7%C3%A3o%3A%20Fam%C3%ADlia",
      "mailto:geral@museulourinha.org?subject=Apoio%20Mecenas%2FEmpresas",
    ];

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "GuardioesPage" });
  return pageMetadata({ locale, path: "/guardioes", title: t("meta"), description: excerpt(t("lead")) });
}

export default async function GuardioesPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("GuardioesPage");
  const paras = (key: string) => (t.raw(key) as string[]).map((p) => <p key={p}>{p}</p>);

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-pegada-lima.png" artSmall />
      <SubNav label={t("subnav.label")} items={SECTIONS.map((id) => ({ id, label: t(`subnav.${id}`) }))} />

      {/* 01 · Ser Guardião */}
      <section className="sec" id="ser-guardiao">
        <div className="container">
          <div className="split w">
            <div className="reveal">
              <div className="shead">
                <div className="eyebrow">{t("be.eyebrow")}</div>
                <h2>{t("be.title")}</h2>
              </div>
              <div className="prose">{paras("be.prose")}</div>
            </div>
            <div className="reveal">
              <div className="frame r34 curtain">
                <img alt={t("be.fossilAlt")} data-par="" src="/img/guardiao-fossil-mao.jpg" />
              </div>
            </div>
          </div>
          <div className="split w" style={{ marginTop: 70 }}>
            <div className="reveal">
              <div className="frame r34 curtain">
                <img alt={t("be.thanksAlt")} src="/img/guardiao-obrigado.jpg" />
              </div>
            </div>
            <div className="reveal">
              <h3 className="h3">{t("be.thanksTitle")}</h3>
              <div className="prose">{paras("be.thanks")}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · Formas de ser Guardião */}
      <section className="sec alt" id="formas-de-apoio">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("ways.eyebrow")}</div>
            <h2>{t("ways.title")}</h2>
            <p>{t("ways.text")}</p>
          </div>
          <div className="prices p4 stagger">
            {(t.raw("ways.prices") as string[][]).map(([k, v, s, desc, cta], i) => (
              <div key={k} className={`price${i === 0 ? " hl" : ""} reveal`}>
                <span className="k">{k}</span>
                <div className="v">{v}</div>
                <div className="s">{s}</div>
                <p className="desc">{desc}</p>
                {PRICE_LINKS[i].startsWith("/") ? (
                  <Link className={`btn ${i === 0 ? "btn-lm" : "btn-az"}`} href={PRICE_LINKS[i]}>
                    {cta}
                  </Link>
                ) : (
                  <a className={`btn ${i === 0 ? "btn-lm" : "btn-az"}`} href={PRICE_LINKS[i]}>
                    {cta}
                  </a>
                )}
              </div>
            ))}
          </div>
          <p className="reveal" style={{ marginTop: 24, color: "var(--muted)" }}>
            {t("ways.payment")}
          </p>
          {SITE_V2 && <p className="reveal socio-arealink">{t.rich("ways.memberArea", { a: (c) => <Link href="/socios">{c}</Link> })}</p>}
        </div>
      </section>

      {/* 03 · Junte-se aos Guardiões */}
      <section className="sec" id="junte-se-aos-guardioes">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("join.eyebrow")}</div>
            <h2>{t("join.title")}</h2>
            <p>{t("join.text")}</p>
          </div>
          <div className="ncards stagger">
            {(t.raw("join.perks") as [string, string][]).map(([title, text]) => (
              <div key={title} className="ncard reveal">
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <div className="split w" style={{ marginTop: 70 }}>
            <div className="reveal">
              <div className="frame curtain" style={{ aspectRatio: "1" }}>
                <img alt={t("join.imgAlt")} src="/img/guardiao-6.jpg" />
              </div>
            </div>
            <div className="reveal">
              <h3 className="h3">{t("join.storyTitle")}</h3>
              <div className="prose">{paras("join.story")}</div>
              <h3 className="h3" style={{ marginTop: 30 }}>
                {t("join.howTitle")}
              </h3>
              <ul className="checks" style={{ color: "var(--ink)" }}>
                <li>
                  <span>
                    {t.rich("join.how1", {
                      form: (c) => (
                        <a href="/ficheiros/ficha-adesao-guardioes.pdf" rel="noopener" target="_blank">
                          {c}
                        </a>
                      ),
                    })}
                  </span>
                </li>
                <li>
                  <span>{t.rich("join.how2", { email: (c) => <a href="mailto:geral@museulourinha.org">{c}</a> })}</span>
                </li>
                <li>
                  <span>{t("join.how3")}</span>
                </li>
                <li>
                  <span>{t("join.how4")}</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="contacts reveal" style={{ marginTop: 40 }}>
            <a href="tel:+351261414003">+351 261 414 003</a>
            <a href="mailto:geral@museulourinha.org">geral@museulourinha.org</a>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="container reveal">
          <div>
            <h2>{t.rich("band.title", { br: () => <br /> })}</h2>
          </div>
          <a className="btn btn-az" href={t("band.href")}>
            {t("band.cta")}
          </a>
        </div>
      </section>
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/guardioes" }]} />
      <PageMotion />
    </>
  );
}
