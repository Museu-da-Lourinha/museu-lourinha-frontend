"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Props = {
  label: string;
  items: { id: string; label: string }[];
};

/**
 * Submenu fixo "Nesta página" (.subnav): marca a secção visível e,
 * no mobile, faz scroll horizontal da barra até ao link ativo.
 * Os cliques nas âncoras são tratados por SiteMotion (Lenis + offset).
 */
export function SubNav({ label, items }: Props) {
  const t = useTranslations("Site");
  const [active, setActive] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        }),
      { rootMargin: "-40% 0px -55% 0px" },
    );
    items.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [items]);

  useEffect(() => {
    const bar = barRef.current;
    const a = active ? bar?.querySelector<HTMLAnchorElement>(`a[href="#${active}"]`) : null;
    if (bar && a) bar.scrollTo({ left: a.offsetLeft - 20, behavior: "smooth" });
  }, [active]);

  return (
    <nav aria-label={t("onThisPage")} className="subnav">
      <div className="in" ref={barRef}>
        <span className="k">{label}</span>
        {items.map(({ id, label }) => (
          <a key={id} href={`#${id}`} className={active === id ? "on" : undefined} aria-current={active === id ? "location" : undefined}>
            {label}
          </a>
        ))}
      </div>
    </nav>
  );
}
