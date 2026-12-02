/* eslint-disable @next/next/no-img-element */
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { StatusBlock, WeekBar } from "@/components/site/MuseumStatus";
import { Verbs } from "./Verbs";

/* Secções da homepage, pela ordem do protótipo (index.html). */

const Arrow = () => <span className="ar">→</span>;

/** 1 · Barra de visita */
export function VisitBar() {
  const t = useTranslations("HomePage.visitbar");
  return (
    <section aria-label={t("aria")} className="visitbar">
      <div className="container">
        <StatusBlock label={t("today")} fallbackTitle={t("openToday")} fallbackSub={t("todayHours")} />
        <div className="vb">
          <span className="k">{t("where")}</span>
          <span className="v">Rua João Luís de Moura, 95</span>
          <a className="s" href="https://maps.google.com/?q=Museu+da+Lourinh%C3%A3" rel="noopener" target="_blank">
            {t("directions")}
          </a>
        </div>
        <div className="vb">
          <span className="k">{t("bookings")}</span>
          <span className="v">
            <a href="tel:+351261414003">+351 261 414 003</a>
          </span>
          <a className="s" href="mailto:reservas@museulourinha.org">
            reservas@museulourinha.org
          </a>
        </div>
        <div className="vb-cta">
          <Link className="btn btn-az" href={`${ROUTES.visitar}#planear-visita`}>
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}

const EXPO_CARDS = [
  { key: "arq", area: "a-arq", anchor: "arqueologia", img: "/img/arq-cranio.jpg", icon: "/img/ic-concha-grena.png" },
  { key: "etn", area: "a-etn", anchor: "etnografia", img: "/img/etn-tear.jpg", icon: "/img/ic-roda-fiar-laranja.png" },
  { key: "jar", area: "a-jar", anchor: "jardim-jurassico", img: "/img/ext-02.jpg", icon: "/img/ic-feto-floresta.png" },
] as const;

/** 2 · Exposições */
export function Exhibitions() {
  const t = useTranslations("HomePage.expo");
  return (
    <section className="expo" id="exposicoes">
      <div className="container">
        <div className="sec-head reveal">
          <div>
            <div className="eyebrow">{t("eyebrow")}</div>
            <h2 className="h2">{t("title")}</h2>
          </div>
          <Link className="link-arrow" href={ROUTES.exposicoes} style={{ color: "var(--azulao)" }}>
            {t("all")} <Arrow />
          </Link>
        </div>
        <Link className="feature a-pal reveal" href={`${ROUTES.exposicoes}#paleontologia`}>
          <div className="ph curtain">
            <img alt={t("pal.alt")} data-par="" src="/img/pal-esqueleto.jpg" />
          </div>
          <div className="tx">
            <div>
              <span className="tag">{t("pal.tag")}</span>
              <h3>{t("pal.title")}</h3>
              <p>{t("pal.text")}</p>
            </div>
            <span className="link-arrow" style={{ marginTop: 34 }}>
              {t("view")} <Arrow />
            </span>
          </div>
          <img alt="" className="deco mask" src="/img/ic-trex-azulao.png" />
        </Link>
        <div className="cards">
          {EXPO_CARDS.map((c) => (
            <Link key={c.key} className={`card ${c.area} reveal`} href={`${ROUTES.exposicoes}#${c.anchor}`}>
              <div className="ph">
                <img alt={t(`${c.key}.alt`)} src={c.img} />
                <div className="ov">
                  <img alt="" className="mask" src={c.icon} />
                </div>
              </div>
              <div className="bd">
                <span className="tag">{t(`${c.key}.tag`)}</span>
                <h3>{t(`${c.key}.title`)}</h3>
                <p>{t(`${c.key}.text`)}</p>
                <span className="link-arrow">
                  {t("view")} <Arrow />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const VISIT_CARDS = [
  { key: "planear", href: `${ROUTES.visitar}#planear-visita`, img: "/img/fachada-museu.jpg" },
  { key: "bilheteira", href: ROUTES.bilheteira, img: "/img/pal-cranio.jpg" },
  { key: "mapa", href: `${ROUTES.visitar}#mapa-do-museu`, img: "/img/ext-13.jpg" },
  { key: "acessibilidade", href: `${ROUTES.visitar}#acessibilidade`, img: "/img/ext-07.jpg" },
] as const;

/** 3 · Visitar */
export function Visit() {
  const t = useTranslations("HomePage.visit");
  return (
    <section className="visit" id="visitar">
      <div className="container">
        <div className="sec-head reveal">
          <div>
            <div className="eyebrow">{t("eyebrow")}</div>
            <h2 className="h2">{t("title")}</h2>
          </div>
          <Link className="link-arrow" href={ROUTES.visitar} style={{ color: "var(--azulao)" }}>
            {t("all")} <Arrow />
          </Link>
        </div>
        <div className="vgrid">
          {VISIT_CARDS.map((c, k) => (
            <Link key={c.key} className="vcard reveal" href={c.href}>
              <div className="ph curtain">
                <span className="n">{String(k + 1).padStart(2, "0")}</span>
                <img alt={t(`cards.${c.key}.alt`)} src={c.img} />
              </div>
              <h3>
                {t(`cards.${c.key}.title`)} <Arrow />
              </h3>
              <p>{t(`cards.${c.key}.text`)}</p>
            </Link>
          ))}
        </div>
        <div className="hours reveal" id="horario">
          <div>
            <span className="k">{t("winter.k")}</span>
            <div className="v">{t("winter.v")}</div>
            <div className="s">{t("winter.s")}</div>
            <WeekBar days={t.raw("week") as string[]} />
          </div>
          <div>
            <span className="k">{t("summer.k")}</span>
            <div className="v">{t("summer.v")}</div>
            <div className="s">{t("summer.s")}</div>
          </div>
          <div>
            <span className="k">{t("contacts")}</span>
            <div className="v">
              <a href="tel:+351261414003">+351 261 414 003</a>
            </div>
            <div className="s">
              <a href="tel:+351261423887">+351 261 423 887</a><br /><a href="mailto:geral@museulourinha.org">geral@museulourinha.org</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 4 · Educação */
export function Education() {
  const t = useTranslations("HomePage.edu");
  return (
    <section className="edu" id="educacao">
      <div className="container">
        <div className="tx">
          <div className="eyebrow">{t("eyebrow")}</div>
          <h2>{t("title")}</h2>
          <div className="sub">{t("sub")}</div>
          <p>{t("p1")}</p>
          <p>{t("p2")}</p>
          <Verbs words={t.raw("verbs") as string[]} />
          <p>{t("p3")}</p>
          <p style={{ fontWeight: 600, color: "#fff" }}>{t("p4")}</p>
          <Link className="btn btn-w" href={`${ROUTES.visitar}#visitas-escolares`} style={{ marginTop: 18 }}>
            {t("cta")}
          </Link>
        </div>
        <div className="ph">
          <img alt={t("alt")} id="eduImg" src="/img/edu-visita-guiada.jpg" />
        </div>
      </div>
      <div className="walker" id="walker">
        <img alt="" className="mask" src="/img/ic-sauropode-w.png" />
      </div>
    </section>
  );
}

const RESEARCH_ANCHORS = [
  "investigacao",
  "equipa-de-investigacao",
  "projectos-de-investigacao",
  "artigos-cientificos",
  "laboratorio",
  "coleccoes",
];

/** 5 · Investigação */
export function Research() {
  const t = useTranslations("HomePage.research");
  const items = t.raw("items") as string[];
  const colls = t.raw("colls") as string[];
  return (
    <section className="research" id="investigacao">
      <img alt="" className="croc mask" src="/img/ic-crocodilo-lima.png" />
      <div className="container">
        <div className="sec-head reveal">
          <div>
            <div className="eyebrow">{t("eyebrow")}</div>
            <h2 className="h2">{t("title")}</h2>
          </div>
        </div>
        <div className="rgrid">
          {items.map((label, k) => (
            <Link key={RESEARCH_ANCHORS[k]} className="ritem reveal" href={`${ROUTES.investigacao}#${RESEARCH_ANCHORS[k]}`}>
              <span>
                <span className="num">{String(k + 1).padStart(2, "0")}</span>
                {label}
              </span>
              <Arrow />
            </Link>
          ))}
        </div>
        <div className="colls reveal">
          <span className="k">{t("collections")}</span>
          {colls.map((c) => (
            <Link key={c} href={`${ROUTES.investigacao}#coleccoes`}>
              {c}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const GUARD_LINKS = [
  { key: "serGuardiao", href: `${ROUTES.guardioes}#ser-guardiao` },
  { key: "formasApoio", href: `${ROUTES.guardioes}#formas-de-apoio` },
  { key: "junteSe", href: `${ROUTES.guardioes}#junte-se-aos-guardioes` },
  { key: "apoiar", href: ROUTES.apoiar },
];

/** 6 · Ser Guardião */
export function Guardian() {
  const t = useTranslations("HomePage.guard");
  return (
    <section className="guard" id="guardiao">
      <div className="container">
        <div className="reveal">
          <div className="eyebrow">{t("eyebrow")}</div>
          <h2>{t.rich("title", { br: () => <br /> })}</h2>
          <div className="sig">{t("sig")}</div>
          <p style={{ fontSize: 19, maxWidth: "44ch", margin: "-14px 0 30px" }}>{t("text")}</p>
          <div className="glinks">
            {GUARD_LINKS.map((l) => (
              <Link key={l.key} href={l.href}>
                {t(`links.${l.key}`)} <span>→</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="art" id="gArt">
          <img alt={t("logoAlt")} className="glogo" src="/img/logo-azulao.png" />
        </div>
      </div>
    </section>
  );
}

const GEAL_LINKS = [
  { key: "historiaFundadores", anchor: "historia-fundadores" },
  { key: "areasAtuacao", anchor: "areas-de-atuacao" },
  { key: "estatutos", anchor: "estatutos" },
  { key: "orgaosSociais", anchor: "orgaos-sociais" },
];

/** 7 · GEAL (a Loja Online está escondida a pedido do Museu, 2026-11-02) */
export function Geal() {
  const t = useTranslations("HomePage.geal");
  return (
    <section className="duo">
      <div className="container" style={{ gridTemplateColumns: "1fr" }}>
        <div className="dcard reveal">
          <span className="eyebrow">{t("eyebrow")}</span>
          <h3>{t("title")}</h3>
          <ul>
            {GEAL_LINKS.map((l) => (
              <li key={l.key}>
                <Link href={`${ROUTES.geal}#${l.anchor}`}>{t(`links.${l.key}`)}</Link>
              </li>
            ))}
          </ul>
          <Link className="link-arrow" href={ROUTES.geal}>
            {t("cta")} <Arrow />
          </Link>
        </div>
      </div>
    </section>
  );
}
