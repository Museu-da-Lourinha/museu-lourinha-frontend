"use client";

import { useEffect, useId, useRef, useState } from "react";

export type SelectOption = { value: string; label: string };

type Props = {
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  /** Controlado (com onChange); sem isto, guarda o valor internamente. */
  value?: string;
  onChange?: (value: string) => void;
  "aria-label"?: string;
};

/**
 * Lista de escolha do backoffice (substitui o <select> nativo, com o aspeto do site).
 * Padrão combobox "select-only" (WAI-ARIA): Enter/Espaço/setas abrem; setas, Home,
 * End e letras movem; Enter escolhe; Escape fecha. Submete num <input type="hidden">.
 * Dentro de um <label>, o clique no rótulo abre a lista e o rótulo dá-lhe o nome.
 */
export function Select({ name, options, defaultValue, value, onChange, "aria-label": ariaLabel }: Props) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ s: "", t: 0 });
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));
  const selected = options[selectedIndex];

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    if (value === undefined) setInner(o.value);
    onChange?.(o.value);
    setOpen(false);
    btn.current?.focus();
  };

  const show = (at = selectedIndex) => {
    // Abre para cima se não houver espaço por baixo.
    const r = btn.current?.getBoundingClientRect();
    setUp(!!r && window.innerHeight - r.bottom < Math.min(320, options.length * 42 + 16) && r.top > window.innerHeight - r.bottom);
    setActive(at);
    setOpen(true);
  };

  // Fecha ao clicar fora; mantém a opção ativa visível.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!btn.current?.parentElement?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const move: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last, PageDown: Math.min(active + 8, last), PageUp: Math.max(active - 8, 0) };
    if (e.key in move) {
      e.preventDefault();
      setActive(move[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Escrever as primeiras letras salta para a opção.
      const now = Date.now();
      typed.current = { s: (now - typed.current.t < 700 ? typed.current.s : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.s));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <span className={`bo-select${open ? " open" : ""}${up ? " up" : ""}`}>
      <input type="hidden" name={name} value={current} readOnly />
      <button
        ref={btn}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-label={ariaLabel}
        className="bo-select-btn"
        onClick={(e) => {
          e.preventDefault();
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
      >
        <span className="bo-select-value">{selected?.label ?? ""}</span>
        <svg aria-hidden="true" className="bo-select-chev" viewBox="0 0 12 8" width="12" height="8">
          <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <ul ref={list} id={`${id}-list`} role="listbox" className="bo-select-list" hidden={!open} tabIndex={-1}>
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={o.value === current}
            className={i === active ? "active" : undefined}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              // Dentro de um <label>, o clique reabriria a lista (o rótulo "clica" no botão).
              e.preventDefault();
              choose(i);
            }}
          >
            <svg aria-hidden="true" className="bo-select-tick" viewBox="0 0 12 10" width="12" height="10">
              <path d="M1 5.2l3.3 3.3L11 1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            {o.label}
          </li>
        ))}
      </ul>
    </span>
  );
}
