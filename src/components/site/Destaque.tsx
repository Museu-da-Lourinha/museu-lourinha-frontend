"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type DestaqueData = {
  enabled?: boolean;
  eyebrow?: string;
  title?: string;
  text?: string;
  image?: string;
  cta_text?: string;
  cta_link?: string;
};

const STORAGE_KEY = "destaqueFechado";

/**
 * Pop-up de destaque. Conteúdo em public/destaques.json (provisório;
 * passa para o Strapi numa fase seguinte). Fechado uma vez, não volta
 * a aparecer na mesma sessão.
 */
export function Destaque() {
  const t = useTranslations("Site.destaque");
  const [data, setData] = useState<DestaqueData | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY)) return;
    } catch {}
    let timer: number | undefined;
    fetch("/destaques.json")
      .then((r) => r.json())
      .then((d: DestaqueData) => {
        if (!d || !d.enabled || !d.title) return;
        setData(d);
        timer = window.setTimeout(() => setShown(true), 1500);
      })
      .catch(() => {});
    return () => window.clearTimeout(timer);
  }, []);

  const close = () => {
    setShown(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {}
  };

  return (
    <div className={`destaque${shown ? " show" : ""}`} id="destaque">
      <button type="button" aria-label={t("close")} className="x" onClick={close}>
        <svg fill="none" height="16" viewBox="0 0 24 24" width="16">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
        </svg>
      </button>
      {data?.image && (
        <div className="ph">
          <img alt={data.title} src={data.image} />
        </div>
      )}
      <div className="bd">
        <div className="eyebrow">{data?.eyebrow || t("eyebrow")}</div>
        <h3>{data?.title}</h3>
        <p>{data?.text}</p>
        <a className="btn btn-az" href={data?.cta_link || "#"}>
          {data?.cta_text || t("cta")}
        </a>
      </div>
    </div>
  );
}
