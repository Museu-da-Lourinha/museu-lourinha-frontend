/* eslint-disable @next/next/no-img-element */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { LiveStatus, Season, WeekBar } from "@/components/site/MuseumStatus";
import { SchoolForm } from "@/components/visitar/SchoolForm";

type Props = {
  params: Promise<{ locale: string }>;
};

const SECTIONS = ["planear-visita", "bilheteira", "visitas-escolares", "onde-estamos", "mapa-do-museu", "acessibilidade", "horario"];

const VISIT_TYPES = [
  { key: "livre", img: "/img/assets/visitar/planear-visita/visita-livre.jpg" },
  { key: "guiada", img: "/img/visitar-guiada-museu.jpg" },
  { key: "campo", img: "/img/assets/visitar/planear-visita/visita-guiada-campo.jpg" },
  { key: "workshop", img: "/img/assets/visitar/planear-visita/workshop-paleontologia.jpg" },
];

const SCHOOL_EXPS = [
  { key: "simples", img: "/img/assets/visitar/visitas-escolares/visita-simples.jpg" },
  { key: "guiada", img: "/img/assets/visitar/visitas-escolares/visita-guiada.jpg" },
  { key: "museuCampo", img: "/img/escolas-laboratorio.jpg" },
  { key: "campo", img: "/img/escolas-guiada-campo.jpg" },
];

const MAP_IMG = "/img/assets/visitar/mapa-museu-lourinha.png";

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "VisitarPage" });
  return pageMetadata({ locale, path: "/visitar", title: t("meta"), description: excerpt(t("plan.title"), t("where.text"), t("hours.text")) });
}

export default async function VisitarPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("VisitarPage");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} art="/img/ic-ginkgo-lima.png" />
      <SubNav label={t("subnav.label")} items={SECTIONS.map((id) => ({ id, label: t(`subnav.${id}`) }))} />

      {/* 01 · Planear Visita */}
      <section className="sec alt" id="planear-visita">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("plan.eyebrow")}</div>
            <h2>{t("plan.title")}</h2>
          </div>
          <div className="vtypes">
            {VISIT_TYPES.map(({ key, img }) => (
              <article key={key} className="vtype reveal">
                <div className="frame curtain">
                  <img alt={t(`plan.types.${key}.alt`)} data-par="" src={img} />
                </div>
                <div className="bd">
                  <span className="tag">{t(`plan.types.${key}.tag`)}</span>
                  <h3>{t(`plan.types.${key}.title`)}</h3>
                  <ul className="facts">
                    {(t.raw(`plan.types.${key}.facts`) as string[]).map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  {(t.raw(`plan.types.${key}.text`) as string[]).map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  <Link className="btn btn-az" href={ROUTES.bilheteira}>
                    {t(`plan.types.${key}.cta`)}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bilheteira */}
      <section className="band" id="bilheteira" style={{ scrollMarginTop: 190 }}>
        <div className="container reveal">
          <div>
            <h2>{t("band.title")}</h2>
            <p>{t("band.text")}</p>
          </div>
          <Link className="btn btn-az" href={ROUTES.bilheteira}>
            {t("band.cta")}
          </Link>
        </div>
      </section>

      {/* 03 · Visitas Escolares */}
      <section className="sec az" id="visitas-escolares">
        <div className="container">
          <div className="split">
            <div className="shead reveal">
              <div className="eyebrow">{t("school.eyebrow")}</div>
              <h2>{t("school.title")}</h2>
            </div>
            <div className="prose reveal" style={{ color: "rgba(255,255,255,.88)" }}>
              <h3 className="h3">{t("school.h3")}</h3>
              <p>{t("school.p1")}</p>
              <p style={{ fontWeight: 600, color: "#fff" }}>{t("school.lead")}</p>
              {t.has("school.programme") && (
                <p style={{ fontWeight: 700 }}>
                  {t.rich("school.programme", {
                    link: (chunks) => (
                      <a
                        href="/ficheiros/aprender-com-o-museu.pdf"
                        rel="noopener"
                        target="_blank"
                        style={{ color: "var(--lima)", textDecoration: "underline" }}
                      >
                        {chunks}
                      </a>
                    ),
                  })}
                </p>
              )}
            </div>
          </div>
          <div className="verbs-list stagger">
            {(t.raw("school.verbs") as [string, string][]).map(([b, s]) => (
              <div key={b} className="reveal">
                <b>{b}</b>
                <span>{s}</span>
              </div>
            ))}
          </div>
          <h3 className="h3 reveal" style={{ marginTop: 70 }}>
            {t("school.choose")}
          </h3>
          <div className="exps stagger">
            {SCHOOL_EXPS.map(({ key, img }, k) => (
              <div key={key} className="exp reveal">
                <div className="frame curtain">
                  <img alt={t(`school.exps.${key}.alt`)} src={img} />
                </div>
                <div className="bd">
                  <span className="n">{String(k + 1).padStart(2, "0")}</span>
                  <h4>{t(`school.exps.${key}.title`)}</h4>
                  <p>{t(`school.exps.${key}.text`)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="howto reveal">
            <div>
              <h3 className="h3">{t("school.howto.title")}</h3>
              <p>{t("school.howto.p1")}</p>
              <p>{t("school.howto.p2")}</p>
              <p>{t.rich("school.howto.p3", { link: (chunks) => <Link href={ROUTES.bilheteira}>{chunks}</Link> })}</p>
            </div>
            <a className="btn btn-lm" href={t("school.howto.ctaHref")}>
              {t("school.howto.cta")}
            </a>
          </div>
          {/* O formulário só existe em PT (ainda por traduzir pelo Museu). */}
          {t.has("school.form.title") && (
            <div id="form-visitas-escolares" style={{ scrollMarginTop: 190 }}>
              <SchoolForm />
            </div>
          )}
        </div>
      </section>

      {/* 04 · Onde Estamos */}
      <section className="sec" id="onde-estamos">
        <div className="container">
          <div className="split c">
            <div className="reveal">
              <div className="shead" style={{ marginBottom: 0 }}>
                <div className="eyebrow">{t("where.eyebrow")}</div>
                <h2>{t("where.title")}</h2>
                <p>{t("where.text")}</p>
              </div>
              <div className="addr">
                Rua João Luís de Moura, 95
                <br />
                2530-158 Lourinhã
              </div>
              <a
                className="btn btn-az"
                href="https://www.google.com/maps/dir/?api=1&destination=Museu+da+Lourinh%C3%A3"
                rel="noopener"
                target="_blank"
              >
                {t("where.cta")}
              </a>
            </div>
            <div className="map reveal">
              <iframe
                loading="lazy"
                src="https://www.google.com/maps?q=Museu+da+Lourinh%C3%A3,+Rua+Jo%C3%A3o+Lu%C3%ADs+de+Moura+95,+Lourinh%C3%A3&output=embed"
                title={t("where.mapTitle")}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 05 · Mapa do Museu */}
      <section className="sec alt" id="mapa-do-museu">
        <div className="container">
          <div className="split w c">
            <button type="button" aria-label={t("map.zoomAria")} className="zoom reveal" data-zoom={MAP_IMG}>
              <img alt={t("map.alt")} src={MAP_IMG} />
              <span className="z">{t("map.zoom")}</span>
            </button>
            <div className="reveal">
              <div className="shead">
                <div className="eyebrow">{t("map.eyebrow")}</div>
                <h2>{t("map.title")}</h2>
                <p>{t("map.text")}</p>
              </div>
              <div className="prose">
                <p>{t("map.prose")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 06 · Acessibilidade */}
      <section className="sec" id="acessibilidade">
        <div className="container">
          <div className="split c">
            <div className="reveal">
              <div className="shead">
                <div className="eyebrow">{t("access.eyebrow")}</div>
                <h2>{t("access.title")}</h2>
              </div>
              <div className="prose">
                <p>{t("access.prose")}</p>
              </div>
            </div>
            <div className="frame r43 curtain">
              <img alt={t("access.alt")} data-par="" src="/img/assets/visitar/acessibilidade-mobilidade.png" />
            </div>
          </div>
        </div>
      </section>

      {/* 07 · Horário */}
      <section className="sec alt" id="horario">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("hours.eyebrow")}</div>
            <h2>{t("hours.title")}</h2>
            <p>{t("hours.text")}</p>
          </div>
          <LiveStatus fallbackTitle={t("hours.openToday")} />
          <div className="seasons reveal">
            <Season season="normal">
              <h3>{t("hours.winter.h")}</h3>
              <div className="d">{t("hours.winter.d")}</div>
              <div className="t">
                {t("hours.winter.t1")}
                <br />
                {t("hours.winter.t2")}
              </div>
              <WeekBar days={t.raw("hours.week") as string[]} style={{ marginTop: 20 }} />
            </Season>
            <Season season="verao">
              <h3>{t("hours.summer.h")}</h3>
              <div className="d">{t("hours.summer.d")}</div>
              <div className="t">
                {t("hours.summer.t1")}
                <br />
                {t("hours.summer.t2")}
              </div>
            </Season>
          </div>
          <div className="notes reveal">
            {(t.raw("hours.notes") as string[]).map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>
      </section>

      <NextPage href={ROUTES.exposicoes} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/visitar" }]} />
      <PageMotion />
    </>
  );
}
