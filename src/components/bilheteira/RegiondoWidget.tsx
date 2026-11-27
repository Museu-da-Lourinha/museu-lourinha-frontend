"use client";

import { useEffect, useRef, useState } from "react";
import { REGIONDO_THEME_CSS } from "./regiondo-theme";

const SCRIPT_SRC = "https://widgets.regiondo.net/catalog/v1/catalog-widget.min.js";
const THEME_TEMPLATE_ID = "regiondo-theme";

export type BookingTab = {
  /** Texto do separador. */
  label: string;
  /** IDs das "tags" do Regiondo (conta do Museu), separados por vírgula. */
  tags: string;
};

/**
 * Bilheteira: separadores próprios do site + widget de reservas do Regiondo.
 *
 * - O <product-catalog-widget> é um custom element que o script do Regiondo
 *   preenche sozinho; é criado só no browser (depois da hidratação).
 * - Os filtros do próprio widget (categorias, localização, datas) estão
 *   escondidos no tema; os separadores filtram por tag através do atributo
 *   `category-filter`. Ao mudar de separador o widget é recriado (o filtro
 *   inicial só é lido quando o widget arranca).
 * - O aspeto é adaptado aos componentes do site com regiondo-theme.ts,
 *   injetado através de um <template> (atributo `styles-template-id`).
 */
export function RegiondoWidget({ widgetId, tabs }: { widgetId: string; tabs: BookingTab[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const tags = tabs[active]?.tags ?? "";

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    if (!document.getElementById(THEME_TEMPLATE_ID)) {
      const tpl = document.createElement("template");
      tpl.id = THEME_TEMPLATE_ID;
      const style = document.createElement("style");
      style.textContent = REGIONDO_THEME_CSS;
      tpl.content.appendChild(style);
      document.body.appendChild(tpl);
    }

    const el = document.createElement("product-catalog-widget");
    el.setAttribute("widget-id", widgetId);
    el.setAttribute("styles-template-id", THEME_TEMPLATE_ID);
    if (tags) el.setAttribute("category-filter", tags);
    el.style.display = "block";
    host.appendChild(el);

    if (!document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      document.body.appendChild(s);
    }
    return () => {
      el.remove();
    };
  }, [widgetId, tags]);

  const choose = (i: number) => {
    if (i === active) return;
    // O widget guarda o estado no URL (re-filter-*, re-product-id): limpar para
    // que o novo separador comece na lista, com o filtro certo.
    const url = new URL(window.location.href);
    [...url.searchParams.keys()]
      .filter((k) => k.startsWith("re-") || k === "rwstep")
      .forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", url);
    setActive(i);
  };

  return (
    <>
      {tabs.length > 1 && (
        <div className="tabs" role="tablist">
          {tabs.map((t, i) => (
            <button
              key={t.tags}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={i === active ? "on" : undefined}
              onClick={() => choose(i)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div ref={ref} />
    </>
  );
}
