"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { NAV, ROUTES } from "@/data/navigation";
import { MobileSearch, SearchBar } from "@/components/SearchBar";
import type { SearchLocale } from "@/types/search";

const Chevron = () => (
  <svg aria-hidden="true" viewBox="0 0 10 10">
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
export function SiteHeader({ shopOpen = false }: { shopOpen?: boolean }) {
  const t = useTranslations("Site");
  const locale = useLocale();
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
    // (O React escuta no próprio document: o stopPropagation da seta não chega para isto.)
    const close = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.(".chev")) return;
      setOpenItem(null);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  // Menu móvel: o CSS depende de body.menu-open. Aberto, o resto da página fica
  // inerte (o teclado e os leitores de ecrã ficam no menu) e o Escape fecha-o.
  const burgerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    const rest = document.querySelectorAll<HTMLElement>("#main, footer, .nav-right");
    rest.forEach((el) => (el.inert = menuOpen));
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      burgerRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      rest.forEach((el) => (el.inert = false));
    };
  }, [menuOpen]);

  // Submenu aberto por teclado: o Escape fecha-o e devolve o foco à seta.
  useEffect(() => {
    if (!openItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      document.querySelector<HTMLButtonElement>(`#chev-${openItem}`)?.focus();
      setOpenItem(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openItem]);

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
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <nav aria-label={t("navAria")} className={`nav${scrolled ? " scrolled" : ""}`} id="nav">
        <div className="nav-in">
          <Link aria-label={t("logoAria")} className="nav-logo" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="Museu da Lourinhã" src="/img/logo-branco.png" />
          </Link>
          <div className="nav-right">
            <div className="nav-top">
              <SearchBar locale={locale as SearchLocale} />
              {shopOpen && (
                <Link className="nav-shop" href={ROUTES.loja}>
                  <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16"><path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" /><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>
                  {t("shopLink")}
                </Link>
              )}
              <LangSwitch />
            </div>
            <div className="nav-links">
              {NAV.map((group) => (
                <div key={group.key} className={`nav-item${openItem === group.key ? " open" : ""}`}>
                  <Link href={group.href}>{t(`nav.${group.key}.label`)}</Link>
                  <button
                    type="button"
                    className="chev"
                    id={`chev-${group.key}`}
                    aria-expanded={openItem === group.key}
                    aria-controls={`dd-${group.key}`}
                    aria-label={t("submenu", { section: t(`nav.${group.key}.label`) })}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleItem(group.key);
                    }}
                  >
                    <Chevron />
                  </button>
                  <div className="dd" id={`dd-${group.key}`}>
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
            ref={burgerRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mmenu"
            aria-label={menuOpen ? t("menuClose") : t("menuAria")}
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

      <div className="mmenu" id="mmenu" inert={!menuOpen}>
        <MobileSearch locale={locale as SearchLocale} onDone={() => setMenuOpen(false)} />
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
          {shopOpen ? (
            <Link className="nav-shop" href={ROUTES.loja} onClick={() => setMenuOpen(false)}>
              <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16"><path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" /><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>
              {t("shopLink")}
            </Link>
          ) : (
            <span />
          )}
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
