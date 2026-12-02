"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Hero da homepage — FECHADO: réplica do site atual do Museu.
 * Não mudar textos, imagens, tamanhos nem layout.
 *
 * Transição: o slide anterior fica opaco por baixo (.prev) enquanto o novo
 * faz fade por cima, para nunca se ver o fundo escuro. Não pôr os dois
 * slides a mudar de opacidade ao mesmo tempo.
 */

const SLIDES = [
  { key: "pal", bg: "/img/hero-bg-pal.jpg", front: "/img/hero-front-pal.webp" },
  { key: "arq", bg: "/img/hero-bg-arq.jpg", front: "/img/hero-front-arq.webp" },
  { key: "etn", bg: "/img/hero-bg-etn.jpg", front: "/img/hero-front-etn.webp" },
  { key: "jar", bg: "/img/hero-bg-jar.jpg", front: null },
] as const;

const SWITCHES = [
  { bg: "#DFDA57", ic: "#25408F", off: "/img/sw-pegada-w.png", on: "/img/sw-pegada-azulao.png" },
  { bg: "#DEEDCB", ic: "#6E3058", off: "/img/sw-biface-w.png", on: "/img/sw-biface-grena.png" },
  { bg: "#ADCDEC", ic: "#D25E39", off: "/img/sw-bilha-w.png", on: "/img/sw-bilha-laranja.png" },
  { bg: "#D3C8E3", ic: "#226432", off: "/img/sw-ginkgo-w.png", on: "/img/sw-ginkgo-floresta.png" },
];

const INTERVAL = 6000;

const REDUCE = "(prefers-reduced-motion: reduce)";
const onReduceChange = (cb: () => void) => {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const PREV_HOLD = 1250;

export function HomeHero() {
  const t = useTranslations("HomePage.hero");
  const [cur, setCur] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const curRef = useRef(0);
  const prevTimer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLElement>(null);

  const go = useCallback((i: number) => {
    if (i !== curRef.current) {
      setPrev(curRef.current);
      window.clearTimeout(prevTimer.current);
      prevTimer.current = window.setTimeout(() => setPrev(null), PREV_HOLD);
    }
    curRef.current = i;
    setCur(i);
  }, []);

  // Rotação automática: parada pelo botão Pausar, com "reduzir movimento"
  // (começa em pausa; o botão permite retomar) e enquanto o foco do teclado
  // está no hero. O rato não a para: o hero ocupa o ecrã inteiro, por isso o
  // cursor está quase sempre por cima e o carrossel nunca rodava. Escolher um
  // slide recomeça a contagem dos 6 s.
  const reduce = useSyncExternalStore(onReduceChange, () => window.matchMedia(REDUCE).matches, () => false);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const paused = userPaused ?? reduce;
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (paused || held) return;
    const id = window.setTimeout(() => go((curRef.current + 1) % SLIDES.length), INTERVAL);
    return () => window.clearTimeout(id);
  }, [cur, paused, held, go]);

  useEffect(() => {
    // Pré-descodifica as imagens para a transição não "piscar".
    rootRef.current?.querySelectorAll<HTMLImageElement>(".slide img").forEach((im) => {
      im.decode?.().catch(() => {});
    });
    return () => window.clearTimeout(prevTimer.current);
  }, []);

  return (
    <section
      ref={rootRef}
      aria-label={t("aria")}
      aria-roledescription="carousel"
      className="hero"
      onFocus={(e) => {
        // Só o foco do teclado (não o clique num botão do seletor).
        if ((e.target as Element).matches(":focus-visible")) setHeld(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      {SLIDES.map((s, k) => {
        const cls = ["slide", `s${k + 1}`, k === cur ? "on" : "", k === prev && k !== cur ? "prev" : ""].filter(Boolean).join(" ");
        return (
          <div key={s.key} className={cls} aria-hidden={k !== cur}>
            <img alt={t(`alts.${s.key}`)} src={s.bg} loading="eager" fetchPriority={k === 0 ? "high" : undefined} />
            {s.front && (
              <div className="front">
                <img alt="" src={s.front} loading="eager" />
              </div>
            )}
          </div>
        );
      })}
      <div className="hero-shade" />
      <div className="hero-c">
        <h1>{t("title")}</h1>
        <p>{t("p1")}</p>
        <p>{t("p2")}</p>
        <div className="hero-btns">
          <Link className="hb hb-1" href={t("ctaHref")}>
            {t("cta")}
          </Link>
        </div>
      </div>
      <div className="switch">
        <div className="in">
          <span className="lbl" id="swLbl">
            {t(`slides.${SLIDES[cur].key}`)}
          </span>
          {SWITCHES.map((sw, k) => {
            const on = k === cur;
            const lit = on || k === hover;
            return (
              <button
                key={k}
                type="button"
                aria-label={t(`slides.${SLIDES[k].key}`)}
                aria-current={on}
                className={`sw${on ? " on" : ""}`}
                data-i={k}
                data-bg={sw.bg}
                data-ic={sw.ic}
                style={{ background: lit ? sw.bg : "transparent" }}
                onClick={() => go(k)}
                onMouseEnter={() => setHover(k)}
                onMouseLeave={() => setHover(null)}
              >
                <img alt="" className="mask" src={lit ? sw.on : sw.off} />
              </button>
            );
          })}
          <button
            type="button"
            className="sw sw-pause"
            aria-label={paused ? t("play") : t("pause")}
            onClick={() => setUserPaused(!paused)}
          >
            {paused ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
