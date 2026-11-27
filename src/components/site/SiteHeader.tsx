"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { NAV } from "@/data/navigation";

const Chevron = () => (
  <svg viewBox="0 0 10 10">
    <path d="M3.5 2l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

/** Seletor PT/EN: leva sempre à mesma página no outro idioma. */
function LangSwitch() {
  const pathname = usePathname();
  const locale = useLocale();
  return (
    <div className="lang">
      {(["pt", "en"] as const).map((l) => (
        <Link
          key={l}
          href={pathname}
          locale={l}
          hrefLang={l}
          lang={l}
          className={locale === l ? "on" : undefined}
          aria-current={locale === l ? "true" : undefined}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/**
 * Header do site: nav fixa, dropdowns, menu móvel e badge "Protótipo".
 * Réplica 1:1 do protótipo (markup, classes e comportamento de site.js).
 */
export function SiteHeader() {
  const t = useTranslations("Site");
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(!isHome);
  const [protoShown, setProtoShown] = useState(!isHome);

  // Nav sólida: sempre nas páginas interiores; na homepage só depois do hero.
  useEffect(() => {
    const on = () => {
      const y = window.scrollY,
        h = window.innerHeight * 0.85;
      setScrolled(!isHome || y > h - 120);
      setProtoShown(!isHome || y > h);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [isHome]);

  // Submenus abertos por clique fecham com qualquer clique fora.
  useEffect(() => {
    const close = () => setOpenItem(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  // Menu móvel: o CSS depende de body.menu-open.
  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
  }, [menuOpen]);

  // Fecha menus ao mudar de página.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
    setOpenItem(null);
  }

  const toggleItem = (key: string) => setOpenItem((cur) => (cur === key ? null : key));

  return (
    <>
      <nav aria-label={t("navAria")} className={`nav${scrolled ? " scrolled" : ""}`} id="nav">
        <div className="nav-in">
          <Link aria-label={t("logoAria")} className="nav-logo" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="Museu da Lourinhã" src="/img/logo-branco.png" />
          </Link>
          <div className="nav-right">
            <div className="nav-top">
              <button type="button" aria-label={t("searchAria")} className="srch">
                <svg fill="none" height="20" viewBox="0 0 24 24" width="20">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                  <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                </svg>
              </button>
              <LangSwitch />
            </div>
            <div className="nav-links">
              {NAV.map((group) => (
                <div key={group.key} className={`nav-item${openItem === group.key ? " open" : ""}`}>
                  <Link href={group.href}>{t(`nav.${group.key}.label`)}</Link>
                  <span
                    className="chev"
                    role="button"
                    tabIndex={0}
                    aria-expanded={openItem === group.key}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleItem(group.key);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleItem(group.key);
                      }
                    }}
                  >
                    <Chevron />
                  </span>
                  <div className="dd">
                    {group.children.map((c) => (
                      <Link key={c.key} href={c.href}>
                        {t(`nav.${group.key}.${c.key}`)}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label={t("menuAria")}
            className="burger"
            id="burger"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </nav>

      <div className="mmenu" id="mmenu">
        {NAV.map((group) => (
          <details key={group.key}>
            <summary>{t(`nav.${group.key}.label`)}</summary>
            <div>
              {group.children.map((c) => (
                <Link key={c.key} href={c.href} onClick={() => setMenuOpen(false)}>
                  {t(`nav.${group.key}.${c.key}`)}
                </Link>
              ))}
            </div>
          </details>
        ))}
        <div className="mm-foot">
          <LangSwitch />
        </div>
      </div>

      {/* Badge de protótipo: retirar antes da versão final. */}
      <div className={`proto${protoShown ? " show" : ""}`} id="proto">
        <i />
        {t("proto")}
      </div>
    </>
  );
}
