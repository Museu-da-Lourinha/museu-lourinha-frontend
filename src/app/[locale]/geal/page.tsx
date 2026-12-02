/* eslint-disable @next/next/no-img-element */
import { Fragment } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ROUTES } from "@/data/navigation";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { NextPage } from "@/components/site/NextPage";
import { Accordion } from "@/components/site/Accordion";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { gealContent } from "@/lib/site/geal";

/** Órgãos Sociais e documentos vêm da base de dados: renova a cada 5 minutos (e ao guardar no backoffice). */
export const revalidate = 300;

type Props = {
  params: Promise<{ locale: string }>;
};

const TIMELINE_IMGS: Record<string, string> = {
  gruta: "/img/geal-1979-gruta.jpg",
  museuPb: "/img/geal-1984-museu-pb.jpg",
  paimogo94: "/img/assets/geal/escavacao-paimogo-1994.jpg",
  paimogo96: "/img/assets/geal/escavacao-paimogo-1996.jpg",
  hoje: "/img/geal-hoje-e-amanha.jpg",
};

const AIM_ICONS = ["/img/ic-cranio-grena.png", "/img/ic-trex-azulao.png", "/img/ic-sauropode-azulao.png", "/img/ic-ginkgo-floresta.png"];

type TimelineItem = { y: string; title: string; text: string; imgs: [string, string][] };
type Body = { title: string; fund: string; members: [string, string, string][] };
type Year = { year: string; groups: { title: string; docs: [string, string][] }[] };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "GealPage" });
  return pageMetadata({ locale, path: "/geal", title: t("meta"), description: excerpt(t("lead"), t("history.text")) });
}

export default async function GealPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("GealPage");

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/geal-logo-branco.png" artAlt={t("logoAlt")} />
      <SubNav label={t("subnav.label")} items={(t.raw("subnav.items") as [string, string][]).map(([id, label]) => ({ id, label }))} />

      {/* 01 · História / Fundadores */}
      <section className="sec" id="historia-fundadores">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("history.eyebrow")}</div>
            <h2>{t("history.title")}</h2>
            <p>{t("history.text")}</p>
          </div>
          <div className="split w gap-xl">
            <div className="tl">
              <div className="tl-line">
                <i />
              </div>
              {(t.raw("history.items") as TimelineItem[]).map((it) => (
                <div key={it.y} className="tl-item">
                  <div className="y">{it.y}</div>
                  <h3>{it.title}</h3>
                  <p>{it.text}</p>
                  {it.imgs.length > 0 && (
                    <div className="imgs">
                      {it.imgs.map(([key, alt]) => (
                        <div key={key} className="frame curtain">
                          <img alt={alt} src={TIMELINE_IMGS[key]} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="sticky-media reveal">
              <h3 className="h3" style={{ textAlign: "right" }}>{t("history.foundersTitle")}</h3>
              <ul className="names" style={{ columns: 1, textAlign: "right" }}>
                {(t.raw("history.founders") as string[]).map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · Áreas de Atuação */}
      <section className="sec alt" id="areas-de-atuacao">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("areas.eyebrow")}</div>
            <h2>{t("areas.title")}</h2>
            <p>{t("areas.text")}</p>
          </div>
          <div className="aims stagger">
            {(t.raw("areas.aims") as string[]).map((a, k) => (
              <div key={a} className="aim reveal">
                <img alt="" src={AIM_ICONS[k]} />
                <p>{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 · Estatutos e Órgãos Sociais (PT: conteúdo completo; EN: ainda "em breve") */}
      {t.has("docs.title") ? <DocsSection t={t} data={await docsData(locale, t)} /> : <DocsSoonSection t={t} />}

      <NextPage href={ROUTES.museu} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/geal" }]} />
      <PageMotion />
    </>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"GealPage">>>;
type DocsData = { bodies: Body[]; years: Year[]; keys: [string, string][] };

/**
 * Órgãos Sociais e Assembleia Geral da base de dados (backoffice → Site → GEAL),
 * com os números do topo calculados. Se a base de dados falhar, usa o conteúdo
 * antigo em messages.
 */
async function docsData(locale: string, t: T): Promise<DocsData> {
  const keys = t.raw("docs.keys") as [string, string][];
  try {
    const c = await gealContent(locale);
    return {
      bodies: c.bodies,
      years: c.years,
      keys: keys.map(([b, label], i) =>
        i === 1 ? [String(c.counts.bodies), label] : i === 2 ? [String(c.counts.docs), label.replace(/\(\d{4}[–-]\d{4}\)/, c.counts.range ? `(${c.counts.range})` : "")] : [b, label],
      ),
    };
  } catch (e) {
    console.error("[geal] base de dados indisponível", e);
    return { bodies: t.raw("docs.bodies") as Body[], years: t.raw("docs.years") as Year[], keys };
  }
}

function DocsSection({ t, data }: { t: T; data: DocsData }) {
  return (
    <section className="sec" id="estatutos">
      <div className="container">
        <div className="shead reveal">
          <div className="eyebrow">{t("docs.eyebrow")}</div>
          <h2>{t("docs.title")}</h2>
        </div>
        <div className="keys reveal">
          {data.keys.map(([b, s]) => (
            <div key={s}>
              <b>{b}</b>
              <span>{s}</span>
            </div>
          ))}
        </div>

        <h3 className="h3 reveal" style={{ marginTop: 56 }}>
          {t("docs.statutesTitle")}
        </h3>
        <div className="reveal" style={{ marginTop: 14 }}>
          <p className="fund">{t("docs.statutesFund")}</p>
          <ul className="meta">
            <li>
              <a href="/ficheiros/geal/geal-estatutos-publicados.pdf" rel="noopener" target="_blank">
                {t("docs.statutesLink")}
              </a>
            </li>
          </ul>
          <p style={{ marginTop: 16, color: "var(--muted)", fontSize: 14 }}>{t("docs.portal")}</p>
          <ol className="meta" style={{ listStyle: "decimal", paddingLeft: 18 }}>
            {(t.raw("docs.portalSteps") as string[]).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>

        <h3 className="h3 reveal" id="orgaos-sociais" style={{ marginTop: 56 }}>
          {t("docs.bodiesTitle")}
        </h3>
        <div className="acc-grp reveal indent">
          {data.bodies.map((b) => (
            <Accordion key={b.title} title={b.title}>
              <p className="fund">{b.fund}</p>
              <div className="team">
                {b.members.map(([ini, name, role]) => (
                  <div key={name} className="member">
                    <span className="ini">{ini}</span>
                    <b>{name}</b>
                    <span>{role}</span>
                  </div>
                ))}
              </div>
            </Accordion>
          ))}
        </div>

        <h3 className="h3 reveal" id="assembleia-geral" style={{ marginTop: 56 }}>
          {t("docs.assemblyTitle")}
        </h3>
        <p className="reveal" style={{ color: "var(--muted)", marginBottom: 20, maxWidth: "64ch" }}>
          {t("docs.assemblyText")}
        </p>
        <div className="acc-grp reveal indent">
          {data.years.map((y) => (
            <Accordion key={y.year} title={y.year}>
              {y.groups.map((g) => (
                <Fragment key={g.title}>
                  <p className="fund">{g.title}</p>
                  <ul className="meta doclist">
                    {g.docs.map(([label, href]) => (
                      <li key={href}>
                        <a href={href} rel="noopener" target="_blank">
                          {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </Fragment>
              ))}
            </Accordion>
          ))}
        </div>

        <div id="colaboracoes">
          <h3 className="h3 reveal" style={{ marginTop: 56 }}>
            {t("docs.collabTitle")} <span className="soon">{t("docs.soon")}</span>
          </h3>
          <p className="reveal" style={{ marginTop: 14, color: "var(--muted)" }}>
            {t("docs.soonText")}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Versão inglesa do protótipo: só acordeões "Coming soon". */
function DocsSoonSection({ t }: { t: T }) {
  const soon = (title: string) => (
    <Accordion
      title={
        <>
          {title}
          <span className="soon">{t("docsSoon.soon")}</span>
        </>
      }
    >
      <p>{t("docsSoon.soonText")}</p>
    </Accordion>
  );
  return (
    <section className="sec" id="estatutos">
      <div className="container">
        <div className="split">
          <div className="shead reveal">
            <div className="eyebrow">{t("docsSoon.eyebrow")}</div>
            <h2>{t("docsSoon.title")}</h2>
          </div>
          <div className="reveal">
            {(t.raw("docsSoon.items") as [string, string][]).map(([title, id]) =>
              id ? (
                <div key={title} id={id}>
                  {soon(title)}
                </div>
              ) : (
                <Fragment key={title}>{soon(title)}</Fragment>
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
