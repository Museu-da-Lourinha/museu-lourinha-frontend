"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { motionEnabled } from "@/lib/motion";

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
const PREV_HOLD = 1250;

export function HomeHero() {
  const t = useTranslations("HomePage.hero");
  const [cur, setCur] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const curRef = useRef(0);
  const prevTimer = useRef<number | undefined>(undefined);
  const loopTimer = useRef<number | undefined>(undefined);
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

  // Acessibilidade: sem rotação automática com "reduzir movimento"; em pausa
  // enquanto o rato ou o foco do teclado estão no hero.
  const loop = useCallback(() => {
    window.clearInterval(loopTimer.current);
    if (!motionEnabled()) return;
    loopTimer.current = window.setInterval(() => go((curRef.current + 1) % SLIDES.length), INTERVAL);
  }, [go]);
  const pause = () => window.clearInterval(loopTimer.current);

  useEffect(() => {
    // Pré-descodifica as imagens para a transição não "piscar".
    rootRef.current?.querySelectorAll<HTMLImageElement>(".slide img").forEach((im) => {
      im.decode?.().catch(() => {});
    });
    loop();
    return () => {
      window.clearInterval(loopTimer.current);
      window.clearTimeout(prevTimer.current);
    };
  }, [loop]);

  return (
    <section
      ref={rootRef}
      aria-label={t("aria")}
      aria-roledescription="carousel"
      className="hero"
      onMouseEnter={pause}
      onMouseLeave={loop}
      onFocus={pause}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) loop();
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
        </div>
      </div>
    </section>
  );
}
