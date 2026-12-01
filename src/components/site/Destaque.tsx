"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PublicHighlight } from "@/lib/site/highlights";

const STORAGE_KEY = "destaqueFechado";

/**
 * Pop-up de destaque. Conteúdo editado no backoffice (Site → Destaques),
 * servido por /api/site/destaque. Fechado uma vez, esse destaque não volta a
 * aparecer na mesma sessão (um destaque novo aparece).
 */
export function Destaque() {
  const t = useTranslations("Site.destaque");
  const locale = useLocale();
  const [data, setData] = useState<PublicHighlight | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    fetch(`/api/site/destaque?locale=${locale}`)
      .then((r) => r.json())
      .then(({ highlight: d }: { highlight: PublicHighlight | null }) => {
        if (!d || !d.title) return;
        try {
          if (sessionStorage.getItem(STORAGE_KEY) === d.id) return;
        } catch {}
        setData(d);
        timer = window.setTimeout(() => setShown(true), 1500);
      })
      .catch(() => {});
    return () => window.clearTimeout(timer);
  }, [locale]);

  const close = () => {
    setShown(false);
    try {
      if (data) sessionStorage.setItem(STORAGE_KEY, data.id);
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
        <a className="btn btn-az" href={data?.ctaLink || "#"}>
          {data?.ctaText || t("cta")}
        </a>
      </div>
    </div>
  );
}
