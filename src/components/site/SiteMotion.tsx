"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { usePathname } from "@/i18n/navigation";
import { gsap, ScrollTrigger, motionEnabled, setLenis, scrollToHash } from "@/lib/motion";

const BATCH_SEL = ".cards .card,.vgrid .vcard,.rgrid .ritem,.stagger > *";

/**
 * Movimento comum a todas as páginas (porta 1:1 do bloco "Movimento" de site.js):
 * Lenis (só > 860px), .reveal, cartões em stagger, .curtain, [data-par],
 * cabeçalho .phero, .stamp, .f-strip, .week e timeline.
 * Sem movimento (prefers-reduced-motion) tudo aparece de imediato.
 */
export function SiteMotion() {
  const pathname = usePathname();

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

  // Animações de scroll: refeitas a cada página.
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

    const ctx = gsap.context(() => {
      gsap.utils
        .toArray<HTMLElement>(".reveal")
        .filter((el) => !el.matches(BATCH_SEL))
        .forEach((el) =>
          gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }),
        );
      ScrollTrigger.batch(BATCH_SEL, {
        start: "top 92%",
        onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, stagger: 0.1, duration: 1, ease: "power3.out", overwrite: true }),
      });
      gsap.utils.toArray<HTMLElement>(".curtain").forEach((ph) =>
        gsap.fromTo(
          ph,
          { clipPath: "inset(0 0 100% 0)" },
          { clipPath: "inset(0 0 0% 0)", duration: 1.3, ease: "power4.out", scrollTrigger: { trigger: ph, start: "top 88%" } },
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
        gsap.from(s, { scale: 0.6, rotate: -14, opacity: 0, duration: 1.1, ease: "back.out(1.6)", scrollTrigger: { trigger: s, start: "top 85%" } }),
      );
      if (document.querySelector(".f-strip"))
        gsap.from(".f-strip i", { scaleY: 0, transformOrigin: "bottom", stagger: 0.05, duration: 0.6, ease: "power2.out", scrollTrigger: { trigger: ".f-strip", start: "top 99%" } });
      if (document.querySelector(".week"))
        gsap.from(".week span", { scaleY: 0, transformOrigin: "bottom", stagger: 0.06, duration: 0.6, ease: "power3.out", scrollTrigger: { trigger: ".week", start: "top 92%" } });
      if (document.querySelector(".tl"))
        gsap.utils.toArray<HTMLElement>(".tl-item").forEach((it) =>
          gsap.from(it, { x: -30, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: it, start: "top 85%" } }),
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
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, [pathname]);

  return null;
}
