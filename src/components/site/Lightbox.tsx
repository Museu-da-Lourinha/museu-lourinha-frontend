"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Lightbox simples (#lb): abre com um clique em qualquer elemento
 * [data-zoom="url"] da página; fecha com clique ou Escape.
 * Aberta, é um diálogo: o resto da página fica inerte, o foco vai para o botão
 * de fechar (só visível com o teclado) e volta ao botão que a abriu.
 */
export function Lightbox() {
  const t = useTranslations("Site");
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-zoom]");
      if (!el?.dataset.zoom) return;
      opener.current = el;
      setImg({ src: el.dataset.zoom, alt: el.querySelector("img")?.alt ?? "" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!img) return;
    const rest = document.querySelectorAll<HTMLElement>("#main, footer, #nav");
    rest.forEach((el) => (el.inert = true));
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImg(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      rest.forEach((el) => (el.inert = false));
      opener.current?.focus();
    };
  }, [img]);

  return (
    <div
      className={`lb${img ? " open" : ""}`}
      id="lb"
      onClick={() => setImg(null)}
      role={img ? "dialog" : undefined}
      aria-modal={img ? true : undefined}
      aria-label={img?.alt || undefined}
      inert={!img}
    >
      <button ref={closeRef} type="button" className="lb-x" aria-label={t("close")}>
        <svg aria-hidden="true" fill="none" height="22" viewBox="0 0 24 24" width="22">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
        </svg>
      </button>
      {img && <img alt={img.alt} src={img.src} />}
    </div>
  );
}
