"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PublicHighlight } from "@/lib/site/highlights";

const STORAGE_KEY = "destaqueFechado";

/**
 * Pop-up de destaque. Conteúdo editado no backoffice (Site → Destaques),
 * servido por /api/site/destaque. Aparece pouco depois de a página abrir,
 * num cartão vertical no canto.
 * Fechado uma vez, esse destaque não volta a aparecer na mesma sessão (um
 * destaque novo aparece).
 */
export function Destaque() {
  const t = useTranslations("Site.destaque");
  const locale = useLocale();
  const [data, setData] = useState<PublicHighlight | null>(null);
  const [shown, setShown] = useState(false);
  const [closed, setClosed] = useState(false);
  const titleId = useId();

  useEffect(() => {
    fetch(`/api/site/destaque?locale=${locale}`)
      .then((r) => r.json())
      .then(({ highlight: d }: { highlight: PublicHighlight | null }) => {
        if (!d || !d.title) return;
        try {
          if (sessionStorage.getItem(STORAGE_KEY) === d.id) return;
        } catch {}
        setData(d);
      })
      .catch(() => {});
  }, [locale]);

  // Aparece pouco depois de a página abrir. Depois de fechado não volta.
  useEffect(() => {
    if (!data || closed) return;
    const timer = window.setTimeout(() => setShown(true), 1500);
    return () => window.clearTimeout(timer);
  }, [data, closed]);

  const close = () => {
    // O foco estava no pop-up (que fica inerte): passa para o conteúdo.
    if (document.activeElement?.closest("#destaque")) document.getElementById("main")?.focus();
    setShown(false);
    setClosed(true);
    try {
      if (data) sessionStorage.setItem(STORAGE_KEY, data.id);
    } catch {}
  };

  return (
    <div
      className={`destaque${shown ? " show" : ""}${data?.image ? "" : " no-ph"}`}
      id="destaque"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      inert={!shown}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <button type="button" aria-label={t("close")} className="x" onClick={close}>
        <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
        </svg>
      </button>
      {data?.image && (
        <div className="ph">
          <img alt="" src={data.image} />
        </div>
      )}
      <div className="bd">
        <div className="eyebrow">{data?.eyebrow || t("eyebrow")}</div>
        <h3 id={titleId}>{data?.title}</h3>
        <p>{data?.text}</p>
        {data?.ctaLink && (
          <a className="btn btn-az" href={data.ctaLink}>
            {data.ctaText || t("cta")}
          </a>
        )}
      </div>
    </div>
  );
}
