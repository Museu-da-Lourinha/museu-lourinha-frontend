"use client";

import { useEffect, useRef } from "react";

const SCRIPT_SRC = "https://widgets.regiondo.net/catalog/v1/catalog-widget.min.js";

/**
 * Widget de reservas do Regiondo (conta do Museu), como no protótipo.
 *
 * O <product-catalog-widget> é um custom element que o script do Regiondo
 * preenche sozinho. É criado só no browser (depois da hidratação) para o React
 * não entrar em conflito com o conteúdo que o script lá mete.
 */
export function RegiondoWidget({ widgetId }: { widgetId: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const el = document.createElement("product-catalog-widget");
    el.setAttribute("widget-id", widgetId);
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
  }, [widgetId]);

  return <div ref={ref} style={{ display: "contents" }} />;
}
