"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { SearchHit, SearchLocale } from "@/types/search";
import { Marked } from "@/components/search/Marked";

const DEBOUNCE_MS = 200;
const MIN_CHARS = 2;

type Result = { q: string; total: number; hits: SearchHit[] };

/**
 * Caixa de pesquisa da navegação: a lupa do protótipo (.srch) abre um campo
 * com sugestões (padrão combobox). Enter sem sugestão escolhida abre a página
 * de resultados; sem JavaScript, o formulário leva lá diretamente.
 */
export function SearchBar({ locale }: { locale: SearchLocale }) {
  const t = useTranslations("Search");
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLFormElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const seq = useRef(0);
  const listId = useId();

  const q = query.trim();
  const showList = expanded && q.length >= MIN_CHARS && result?.q === q;
  const hits = showList ? result.hits : [];

  const close = (focusOpener = false) => {
    setExpanded(false);
    setActive(-1);
    if (focusOpener) requestAnimationFrame(() => openerRef.current?.focus());
  };

  // Fecha ao clicar fora da caixa.
  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current?.contains(e.target as Node)) return;
      setExpanded(false);
      setActive(-1);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [expanded]);

  const onChange = (value: string) => {
    setQuery(value);
    setActive(-1);
    window.clearTimeout(timer.current);
    const v = value.trim();
    if (v.length < MIN_CHARS) return;
    const n = ++seq.current;
    timer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/pesquisa?locale=${locale}&q=${encodeURIComponent(v)}`);
        const data = (await res.json()) as { total: number; hits: SearchHit[] };
        if (n === seq.current) setResult({ q: v, ...data });
      } catch {
        if (n === seq.current) setResult({ q: v, total: 0, hits: [] });
      }
    }, DEBOUNCE_MS);
  };

  const go = (href: string) => {
    close();
    setQuery("");
    setResult(null);
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && hits.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (e.key === "ArrowUp" && hits.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? hits.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0 && hits[active]) {
      e.preventDefault();
      go(hits[active].url);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (active >= 0) setActive(-1);
      else close(true);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q) return;
    go(`/pesquisa?q=${encodeURIComponent(q)}`);
  };

  const optionId = (i: number) => `${listId}-${i}`;

  if (!expanded) {
    return (
      <button ref={openerRef} type="button" aria-label={t("openLabel")} onClick={() => setExpanded(true)} className="srch">
        <SearchIcon size={20} />
      </button>
    );
  }

  return (
    <form ref={boxRef} role="search" action={`/${locale}/pesquisa`} className="srch-box" onSubmit={onSubmit}>
      <span className="srch-ic" aria-hidden="true">
        <SearchIcon size={18} />
      </span>
      <input
        autoFocus
        name="q"
        type="search"
        role="combobox"
        aria-label={t("label")}
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("placeholder")}
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <button type="button" className="srch-x" aria-label={t("closeLabel")} onClick={() => close(true)}>
        <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
        </svg>
      </button>

      <div className="srch-pop" hidden={!showList}>
        <ul id={listId} role="listbox" aria-label={t("label")}>
          {hits.map((hit, i) => (
            <li key={hit.id} id={optionId(i)} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)}>
              <Link href={hit.url} tabIndex={-1} onClick={() => go(hit.url)}>
                <span className="srch-type">{hit.context ? `${t(`type.${hit.type}`)} · ${hit.context}` : t(`type.${hit.type}`)}</span>
                <span className="srch-title">
                  <Marked text={hit.title} marks={hit.titleMarks} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {showList && result.total === 0 && <p className="srch-empty">{t("noResults", { query: q })}</p>}
        {showList && result.total > 0 && (
          <button type="submit" className="srch-all">
            {t("viewAll", { count: result.total })} <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {showList ? t("resultsCount", { count: result.total }) : ""}
      </span>
    </form>
  );
}

/** Campo simples para o menu móvel: leva à página de resultados. */
export function MobileSearch({ locale, onDone }: { locale: SearchLocale; onDone?: () => void }) {
  const t = useTranslations("Search");
  const router = useRouter();
  return (
    <form
      role="search"
      action={`/${locale}/pesquisa`}
      className="mm-search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        if (!q) return;
        onDone?.();
        router.push(`/pesquisa?q=${encodeURIComponent(q)}`);
      }}
    >
      <input name="q" type="search" aria-label={t("label")} placeholder={t("placeholder")} enterKeyHint="search" autoComplete="off" />
      <button type="submit" aria-label={t("submitLabel")}>
        <SearchIcon size={18} />
      </button>
    </form>
  );
}

function SearchIcon({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}
