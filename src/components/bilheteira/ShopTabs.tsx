/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { Link } from "@/i18n/navigation";

export type ShopCard = {
  slug: string;
  href: string;
  name: string;
  image: string;
  text: string;
  /** "Desde 3,00 €" / "Duração: 2 h" … */
  meta: string[];
  cta: string;
};

export type ShopTab = { key: string; label: string; intro?: string; cards: ShopCard[] };

/**
 * Separadores (Público em geral / Escolas) + cartões de produto (.cards .card).
 * Os cartões não levam .reveal: o separador escondido entraria no batch do
 * ScrollTrigger com posições erradas. Quem anima é o contentor (.reveal).
 */
export function ShopTabs({ tabs }: { tabs: ShopTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const tab = tabs.find((t) => t.key === active) ?? tabs[0];
  const listRef = useRef<HTMLDivElement>(null);

  // Padrão de separadores: setas esquerda/direita, Home e End mudam de separador.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.key === tab.key);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const k = tabs[(next + tabs.length) % tabs.length].key;
    setActive(k);
    listRef.current?.querySelector<HTMLButtonElement>(`#tabbtn-${k}`)?.focus();
  };

  return (
    <div>
      <div className="tabs" role="tablist" ref={listRef} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button
            key={t.key}
            aria-controls={`tab-${t.key}`}
            aria-selected={t.key === tab.key}
            className={t.key === tab.key ? "on" : undefined}
            id={`tabbtn-${t.key}`}
            onClick={() => setActive(t.key)}
            role="tab"
            tabIndex={t.key === tab.key ? 0 : -1}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div aria-labelledby={`tabbtn-${tab.key}`} id={`tab-${tab.key}`} role="tabpanel" tabIndex={0}>
        {tab.intro && <p className="shop-intro">{tab.intro}</p>}
        <div className="cards shop-cards">
          {tab.cards.map((c) => (
            <Link key={c.slug} className="card a-pal" href={c.href}>
              <div className="ph">
                {/* Como os cartões do Regiondo no protótipo: ao passar o rato a foto aproxima-se e o cartão ganha sombra (sem trocar de imagem). */}
                <img alt="" src={c.image} />
              </div>
              <div className="bd">
                <h3>{c.name}</h3>
                <p>{c.text}</p>
                {c.meta.length > 0 && (
                  <ul className="shop-meta">
                    {c.meta.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
                <span className="link-arrow">
                  {c.cta} <span className="ar">→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
