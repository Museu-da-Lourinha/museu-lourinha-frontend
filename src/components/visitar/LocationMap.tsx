"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, motionEnabled } from "@/lib/motion";
import { LOCATION_MAP_SVG } from "./location-map-svg";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Mapa esquemático da localização. Com movimento, abre na região Oeste
 * (Peniche, Torres Vedras, A8) e faz zoom até à vila, onde fica o mapa de pormenor.
 * Sem movimento (prefers-reduced-motion ou sem JS) mostra logo o mapa da vila.
 */
export function LocationMap({ label, cta, href }: { label: string; cta: string; href: string }) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const svg = ref.current?.querySelector("svg");
    if (!svg || !motionEnabled()) return;
    const reg = svg.querySelector<SVGGElement>(".lm-reg");
    const town = svg.querySelector<SVGGElement>(".lm-town");
    const labs = svg.querySelector<SVGGElement>(".lm-labs");
    if (!reg || !town || !labs) return;
    // Museu em cada camada: posição (px do viewBox) e escala (px por metro).
    const [Rx, Ry, kr] = (svg.dataset.reg ?? "").split(",").map(Number);
    const [Tx, Ty, kt] = (svg.dataset.town ?? "").split(",").map(Number);
    const items = [...labs.querySelectorAll<SVGGElement>(".lm-lab")].map((g) => ({
      g,
      x: Number(g.dataset.x),
      y: Number(g.dataset.y),
      home: g.classList.contains("lm-home"),
    }));

    // q = progresso do zoom em escala logarítmica (0 = região, 1 = vila).
    const apply = (q: number) => {
      const k = kr * Math.pow(kt / kr, q);
      const px = Rx + (Tx - Rx) * q;
      const py = Ry + (Ty - Ry) * q;
      reg.setAttribute("transform", `translate(${px} ${py}) scale(${k / kr}) translate(${-Rx} ${-Ry})`);
      town.setAttribute("transform", `translate(${px} ${py}) scale(${k / kt}) translate(${-Tx} ${-Ty})`);
      reg.setAttribute("opacity", String(1 - clamp((q - 0.82) / 0.18)));
      town.setAttribute("opacity", String(clamp((q - 0.68) / 0.24)));
      labs.setAttribute("opacity", "1");
      for (const it of items) {
        const x = px + (it.x - Rx) * (k / kr);
        const y = py + (it.y - Ry) * (k / kr);
        it.g.setAttribute("transform", `translate(${x} ${y})`);
        it.g.setAttribute("opacity", String(1 - clamp(it.home ? (q - 0.5) / 0.2 : (q - 0.25) / 0.25)));
      }
    };

    const st = { q: 0 };
    apply(0);
    const tl = gsap.timeline({ paused: true, delay: 0.5 });
    tl.to(st, { q: 1, duration: 3.4, ease: "power2.inOut", onUpdate: () => apply(st.q) });
    const trig = ScrollTrigger.create({ trigger: svg, start: "top 70%", once: true, onEnter: () => tl.play() });

    return () => {
      trig.kill();
      tl.kill();
      for (const el of [reg, town, ...items.map((i) => i.g)]) el.removeAttribute("transform");
      reg.setAttribute("opacity", "0");
      labs.setAttribute("opacity", "0");
      town.removeAttribute("opacity");
    };
  }, []);

  return (
    <a className="map locmap reveal" href={href} rel="noopener" target="_blank" aria-label={`${label}. ${cta}`} ref={ref}>
      <span className="locmap-svg" dangerouslySetInnerHTML={{ __html: LOCATION_MAP_SVG }} />
      <span className="locmap-go">
        {cta} <span aria-hidden="true">↗</span>
      </span>
      <span className="locmap-osm">© OpenStreetMap contributors</span>
    </a>
  );
}
