"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, motionEnabled, setLenis, scrollToHash } from "@/lib/motion";

const BATCH_SEL = ".cards .card,.vgrid .vcard,.rgrid .ritem,.stagger > *";

/**
 * Movimento ao nível do site (vive no layout): Lenis (só > 860px) e scroll
 * suave das âncoras. As animações de cada página estão em <PageMotion />.
 */
export function SiteMotion() {
  // Lenis: uma instância para toda a sessão.
  useEffect(() => {
    if (!motionEnabled() || window.innerWidth <= 860) return;
    const l = new Lenis({ duration: 1.1 });
    setLenis(l);
    l.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => l.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      l.destroy();
      setLenis(null);
    };
  }, []);

  // Âncoras da própria página ("#…" ou "/pt/museu#…" estando já em /pt/museu):
  // scroll (suave com Lenis) com o offset da nav + subnav. Sem isto o Next salta
  // sem offset e os títulos dentro de uma secção ficam escondidos por baixo da nav.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[href*='#']");
      if (!a || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      const hash = decodeURIComponent(url.hash);
      if (hash.length < 2 || !document.getElementById(hash.slice(1))) return;
      e.preventDefault();
      if (location.hash !== url.hash) history.pushState(history.state, "", url.hash);
      scrollToHash(`#${CSS.escape(hash.slice(1))}`);
    };
    // Captura: corre antes do <Link> do Next, que faria o salto nativo.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}

/**
 * Animações de scroll comuns (porta 1:1 do bloco "Movimento" de site.js):
 * .reveal, cartões em stagger, .curtain, [data-par], cabeçalho .phero, .stamp,
 * .week e timeline. Sem movimento (prefers-reduced-motion) tudo
 * aparece de imediato.
 *
 * Cada página renderiza <PageMotion /> no fim: assim o efeito só corre depois
 * de a página estar hidratada (o GSAP mexe nos estilos inline do DOM).
 */
export function PageMotion() {
  useEffect(() => {
    if (!motionEnabled()) {
      document.querySelectorAll<HTMLElement>(".reveal").forEach((e) => {
        e.style.opacity = "1";
        e.style.transform = "none";
      });
      return;
    }

    const hashTimer = window.setTimeout(() => {
      if (location.hash) scrollToHash(location.hash, true);
    }, 60);

    // Ao chegar a uma âncora vinda de outra página, imagens e conteúdos que
    // carregam depois empurram a secção para baixo: volta a acertar enquanto a
    // página assenta (até 3 s), a não ser que a pessoa já tenha feito scroll.
    const arrived = Date.now();
    let userMoved = false;
    let settleTimer = 0;
    const moved = () => (userMoved = true);
    const settle = () => {
      if (!location.hash || userMoved || Date.now() - arrived > 3000) return;
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => !userMoved && scrollToHash(location.hash, true), 80);
    };
    const inputs = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    inputs.forEach((ev) => window.addEventListener(ev, moved, { passive: true }));
    document.addEventListener("load", settle, true);
    const ro = new ResizeObserver(settle);
    ro.observe(document.body);

    const ctx = gsap.context(() => {
      gsap.utils
        .toArray<HTMLElement>(".reveal")
        .filter((el) => !el.matches(BATCH_SEL))
        .forEach((el) =>
          gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 97%" } }),
        );
      ScrollTrigger.batch(BATCH_SEL, {
        start: "top 97%",
        onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, stagger: 0.1, duration: 1, ease: "power3.out", overwrite: true }),
      });
      gsap.utils.toArray<HTMLElement>(".curtain").forEach((ph) =>
        gsap.fromTo(
          ph,
          { clipPath: "inset(0 0 100% 0)" },
          { clipPath: "inset(0 0 0% 0)", duration: 1.3, ease: "power4.out", scrollTrigger: { trigger: ph, start: "top 97%" } },
        ),
      );
      gsap.utils.toArray<HTMLElement>("[data-par]").forEach((img) =>
        gsap.fromTo(
          img,
          { yPercent: -5, scale: 1.1 },
          { yPercent: 5, scale: 1.1, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } },
        ),
      );
      // Cabeçalho das páginas interiores
      if (document.querySelector(".phero")) {
        gsap.from(".phero .crumbs, .phero .eyebrow, .phero h1, .phero .lead", { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: "power3.out", delay: 0.1 });
        if (document.querySelector(".phero .art")) {
          gsap.from(".phero .art", { y: 60, rotate: -10, opacity: 0, duration: 1.4, ease: "back.out(1.4)", delay: 0.2 });
          gsap.to(".phero .art", { yPercent: 18, rotate: 6, ease: "none", scrollTrigger: { trigger: ".phero", start: "top top", end: "bottom top", scrub: true } });
        }
      }
      document.querySelectorAll(".stamp").forEach((s) =>
        gsap.from(s, { scale: 0.6, rotate: -14, opacity: 0, duration: 1.1, ease: "back.out(1.6)", scrollTrigger: { trigger: s, start: "top 97%" } }),
      );
      if (document.querySelector(".week"))
        gsap.from(".week span", { scaleY: 0, transformOrigin: "bottom", stagger: 0.06, duration: 0.6, ease: "power3.out", scrollTrigger: { trigger: ".week", start: "top 97%" } });
      if (document.querySelector(".tl"))
        gsap.utils.toArray<HTMLElement>(".tl-item").forEach((it) =>
          gsap.from(it, { x: -30, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: it, start: "top 97%" } }),
        );
      if (document.querySelector(".tl-line"))
        gsap.fromTo(".tl-line i", { scaleY: 0 }, { scaleY: 1, ease: "none", transformOrigin: "top", scrollTrigger: { trigger: ".tl", start: "top 70%", end: "bottom 70%", scrub: true } });
    });

    // Recalcula posições quando as imagens acabam de carregar.
    const refresh = () => ScrollTrigger.refresh();
    if (document.readyState === "complete") requestAnimationFrame(refresh);
    else window.addEventListener("load", refresh, { once: true });

    return () => {
      window.clearTimeout(hashTimer);
      window.clearTimeout(settleTimer);
      inputs.forEach((ev) => window.removeEventListener(ev, moved));
      document.removeEventListener("load", settle, true);
      ro.disconnect();
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, []);

  return null;
}
