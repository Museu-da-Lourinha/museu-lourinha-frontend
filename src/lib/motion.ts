"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

/** Equivalente a `window.MOTION` do protótipo: falso com prefers-reduced-motion. */
export function motionEnabled(): boolean {
  return typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Instância Lenis partilhada (só existe em ecrãs > 860px e com movimento ativo). */
let lenis: Lenis | null = null;
export const getLenis = () => lenis;
export const setLenis = (l: Lenis | null) => {
  lenis = l;
};

/** Offset das âncoras: altura da nav + subnav + 10px (negativo). */
export function anchorOffset(): number {
  const n = document.getElementById("nav");
  const s = document.querySelector<HTMLElement>(".subnav");
  return -((n ? n.offsetHeight : 0) + (s ? s.offsetHeight : 0) + 10);
}

/** Scroll até uma âncora com o offset da nav (Lenis no desktop, nativo no mobile). */
export function scrollToHash(hash: string, immediate = false) {
  const el = hash.length > 1 ? document.querySelector<HTMLElement>(hash) : null;
  if (!el) return;
  // Posição final do elemento: sem o deslocamento da animação de entrada
  // (.reveal começa mais abaixo e sobe), senão o scroll fica curto.
  const tf = getComputedStyle(el).transform;
  const ty = tf && tf !== "none" ? new DOMMatrixReadOnly(tf).m42 : 0;
  const top = el.getBoundingClientRect().top - ty + window.scrollY + anchorOffset();
  const l = getLenis();
  if (l) {
    // O Lenis guarda a altura da página; depois de mudar de página (ou de o
    // conteúdo crescer) ainda tem a antiga e cortaria o scroll antes da secção.
    l.resize();
    l.scrollTo(top, { immediate, force: true });
  } else window.scrollTo({ top, behavior: immediate || !motionEnabled() ? "auto" : "smooth" });
  // Acessibilidade: o foco acompanha o scroll (o Tab seguinte continua na secção).
  if (!el.matches("a[href], button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}
