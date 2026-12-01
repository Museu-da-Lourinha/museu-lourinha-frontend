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
import { staffCards, type StaffCard } from "@/lib/site/staff";

/** Os colaboradores vêm da base de dados: renova a página a cada 5 minutos (e ao guardar no backoffice). */
export const revalidate = 300;

type Props = {
  params: Promise<{ locale: string }>;
};

const SECTIONS = ["sobre-nos", "missao", "exposicoes", "equipa"];

const MISSION_IMGS = ["/img/museu-missao-01.jpg", "/img/museu-missao-02.jpg", "/img/museu-missao-03.jpg"];

const EXPO_CARDS = [
  { key: "pal", area: "a-pal", anchor: "paleontologia", img: "/img/pal-torvosaurus.jpg" },
  { key: "arq", area: "a-arq", anchor: "arqueologia", img: "/img/arq-craneos.jpg" },
  { key: "etn", area: "a-etn", anchor: "etnografia", img: "/img/assets/exposicoes/slide-1-etnografia.png" },
  { key: "jar", area: "a-jar", anchor: "jardim-jurassico", img: "/img/assets/exposicoes/slide-4-jardim.jpg" },
];

/**
 * Colaboradores: vêm da base de dados (backoffice → Site → Colaboradores do Museu).
 * Esta lista (com as funções em messages → MuseuPage.team.roles) só se usa se a
 * base de dados falhar.
 */
const FALLBACK_TEAM = [
  ["CA", "Carla Abreu"],
  ["CT", "Carla Alexandra Tomás"],
  ["AS", "André Saleiro"],
  ["VL", "Victor López Rojas"],
  ["CR", "Cátia F. Ribeiro"],
  ["MM", "Micael Martinho"],
  ["JB", "Jorge Beja"],
  ["CT", "Cláudia Tomé"],
];

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "MuseuPage" });
  return pageMetadata({ locale, path: "/museu", title: t("meta"), description: excerpt(t("lead"), (t.raw("about.prose") as string[])[0]) });
}

export default async function MuseuPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("MuseuPage");
  const n = (k: number) => String(k + 1).padStart(2, "0");
  const roles = t.raw("team.roles") as string[];
  let team: StaffCard[];
  try {
    team = await staffCards(locale);
  } catch (e) {
    console.error("[museu] colaboradores: base de dados indisponível", e);
    team = FALLBACK_TEAM.map(([initials, name], k) => ({ initials, name, role: roles[k] }));
  }

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} art="/img/ic-trex-lima.png" />
      <SubNav label={t("subnav.label")} items={SECTIONS.map((id) => ({ id, label: t(`subnav.${id}`) }))} />

      {/* 01 · Sobre Nós */}
      <section className="sec" id="sobre-nos">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("about.eyebrow")}</div>
            <h2>{t("about.title")}</h2>
          </div>
          <div className="split w" style={{ marginTop: 50 }}>
            <div>
              <div className="reveal">
                <h3 className="h3">{t("about.h3")}</h3>
              </div>
              <div className="prose reveal">
                {(t.raw("about.prose") as string[]).map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            <div className="reveal">
              <div className="frame r34 curtain">
                <img alt={t("about.labAlt")} data-par="" src="/img/museu-bastidores-lab.jpg" />
              </div>
            </div>
          </div>
          <div className="keys reveal">
            {(t.raw("about.keys") as [string, string][]).map(([b, s]) => (
              <div key={b}>
                <b>{b}</b>
                <span>{s}</span>
              </div>
            ))}
          </div>
          <h3 className="h3 reveal" style={{ marginTop: 90 }}>
            {t("about.nucleosTitle")}
          </h3>
          <div className="nucleos stagger">
            {(t.raw("about.nucleos") as string[]).map((p, k) => (
              <div key={k} className="nucleo reveal">
                <span className="n">{n(k)}</span>
                <p>{p}</p>
              </div>
            ))}
          </div>
          <div className="frame r169 curtain" style={{ marginTop: 60 }}>
            <img alt={t("about.dinoAlt")} data-par="" src="/img/museu-dinoparque.jpg" />
          </div>
        </div>
      </section>

      {/* 02 · Missão */}
      <section className="sec alt" id="missao">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("mission.eyebrow")}</div>
            <h2>{t("mission.title")}</h2>
            {t.has("mission.lead") && <p className="lead">{t.rich("mission.lead", { br: () => <br /> })}</p>}
          </div>
          <div className="mission-grid stagger" style={{ marginTop: 50 }}>
            {(t.raw("mission.items") as [string, string][]).map(([alt, text], k) => (
              <div key={k} className="mi reveal">
                <div className="frame curtain">
                  <img alt={alt} src={MISSION_IMGS[k]} />
                </div>
                <div className="bd">
                  <span className="n">{n(k)}</span>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
          <h3 className="h3 reveal" style={{ margin: "80px 0 26px" }}>
            {t("mission.valuesTitle")}
          </h3>
          <div className="ncards stagger">
            {(t.raw("mission.values") as [string, string][]).map(([title, text], k) => (
              <div key={k} className="ncard reveal">
                <div className="n">{n(k)}</div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 · Exposições */}
      <section className="sec" id="exposicoes">
        <div className="container">
          <div className="shead reveal">
            <div className="eyebrow">{t("expo.eyebrow")}</div>
            <h2>{t("expo.title")}</h2>
            <p>{t("expo.text")}</p>
          </div>
          <div className="cards" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
            {EXPO_CARDS.map((c) => (
              <Link key={c.key} className={`card ${c.area} reveal`} href={`${ROUTES.exposicoes}#${c.anchor}`}>
                <div className="ph">
                  <img alt={t(`expo.cards.${c.key}.alt`)} src={c.img} />
                </div>
                <div className="bd">
                  <span className="tag">{t(`expo.cards.${c.key}.tag`)}</span>
                  <h3>{t(`expo.cards.${c.key}.title`)}</h3>
                  <span className="link-arrow">
                    {t("expo.view")} <span className="ar">→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 04 · Equipa */}
      <section className="sec alt" id="equipa">
        <div className="container">
          <div className="split">
            <div className="shead reveal">
              <div className="eyebrow">{t("team.eyebrow")}</div>
              <h2>{t("team.title")}</h2>
            </div>
            <div className="prose reveal">
              {(t.raw("team.prose") as string[]).map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          <h3 className="h3 reveal" style={{ marginTop: 70 }}>
            {t("team.staffTitle")}
          </h3>
          <div className="team stagger">
            {team.map((m) => (
              <div key={m.name} className="member reveal">
                <span className="ini">{m.initials}</span>
                <b>{m.name}</b>
                <span>{m.role}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <NextPage href={ROUTES.exposicoes} small={t("next.small")} label={t("next.label")} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: t("crumb"), path: "/museu" }]} />
      <PageMotion />
    </>
  );
}
