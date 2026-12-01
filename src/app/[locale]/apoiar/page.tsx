/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
};

const SECTIONS = ["apoie-a-sua-maneira", "ser-voluntario"];
const ROLE_IMGS = ["/img/guardiao-jurassico.jpg", "/img/guardiao-patrimonio.jpg", "/img/guardiao-receber.jpg"];

type Role = { title: string; alt: string; items: string[] };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ApoiarPage" });
  return pageMetadata({ locale, path: "/apoiar", title: t("meta"), description: excerpt(t("lead")) });
}

export default async function ApoiarPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("ApoiarPage");
  const paras = (key: string) => (t.raw(key) as string[]).map((p) => <p key={p}>{p}</p>);

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-pegada-lima.png" />
      <SubNav label={t("subnav.label")} items={SECTIONS.map((id) => ({ id, label: t(`subnav.${id}`) }))} />

      {/* 01 · Apoie o Museu à sua maneira */}
      <section className="sec alt" id="apoie-a-sua-maneira">
        <div className="container">
          <div className="split w">
            <div className="reveal">
              <div className="shead">
                <div className="eyebrow">{t("way.eyebrow")}</div>
                <h2>{t("way.title")}</h2>
              </div>
              <div className="prose">{paras("way.prose")}</div>
            </div>
            <div className="reveal">
              <div className="frame curtain" style={{ aspectRatio: "1" }}>
                <img alt={t("way.imgAlt")} src="/img/guardiao-7.jpg" />
              </div>
            </div>
          </div>
          <div className="ncards stagger" style={{ marginTop: 50 }}>
            {(t.raw("way.cards") as [string, string][]).map(([title, text]) => (
              <div key={title} className="ncard reveal">
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="container reveal">
          <div>
            <h2 style={{ fontSize: "clamp(28px,3.4vw,44px)" }}>{t("band.title")}</h2>
          </div>
          <a className="btn btn-az" href="mailto:geral@museulourinha.org?subject=Apoiar%20o%20Museu">
            {t("band.cta")}
          </a>
        </div>
      </section>

      {/* 02 · Ser Voluntário */}
      <section className="sec" id="ser-voluntario">
        <div className="container">
          <div className="split w">
            <div className="reveal">
              <div className="shead">
                <div className="eyebrow">{t("vol.eyebrow")}</div>
                <h2>{t.rich("vol.title", { br: () => <br /> })}</h2>
              </div>
              <div className="prose">{paras("vol.prose")}</div>
              <h3 className="h3" style={{ marginTop: 34 }}>
                {t("vol.profileTitle")}
              </h3>
              <ul className="checks">
                {(t.raw("vol.profile") as string[]).map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            </div>
            <div className="reveal" style={{ marginTop: 90 }}>
              <div className="frame r34 curtain">
                <img alt={t("vol.imgAlt")} data-par="" src="/img/assets/fotos/ser-voluntario-inventario.jpg" />
              </div>
            </div>
          </div>
          <h3 className="h3 reveal" style={{ marginTop: 60 }}>
            {t("vol.rolesTitle")}
          </h3>
          <div className="roles stagger">
            {(t.raw("vol.roles") as Role[]).map((r, k) => (
              <div key={r.title} className="role reveal">
                <div className="frame">
                  <img alt={r.alt} src={ROLE_IMGS[k]} />
                </div>
                <div className="bd">
                  <span className="n">{String(k + 1).padStart(2, "0")}</span>
                  <h4>{r.title}</h4>
                  <ul className="checks">
                    {r.items.map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
          <p className="reveal" style={{ marginTop: 40 }}>
            {t("vol.contact")}{" "}
            <a className="link-arrow" href="mailto:geral@museulourinha.org?subject=Voluntariado">
              {t("vol.contactCta")} <span className="ar">→</span>
            </a>
          </p>
        </div>
      </section>
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/apoiar" }]} />
      <PageMotion />
    </>
  );
}
