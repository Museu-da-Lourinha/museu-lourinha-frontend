"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";

/**
 * Lightbox simples (#lb): abre com um clique em qualquer elemento
 * [data-zoom="url"] da página; fecha com clique ou Escape.
 */
export function Lightbox() {
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = (e.target as Element | null)?.closest<HTMLElement>("[data-zoom]");
      if (!t?.dataset.zoom) return;
      setImg({ src: t.dataset.zoom, alt: t.querySelector("img")?.alt ?? "" });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImg(null);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className={`lb${img ? " open" : ""}`} id="lb" onClick={() => setImg(null)}>
      {img && <img alt={img.alt} src={img.src} />}
    </div>
  );
}
