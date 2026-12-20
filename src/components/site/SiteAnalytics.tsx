"use client";

import { Analytics } from "@vercel/analytics/next";

/** Marca (no localStorage) deste browser: quem entra no backoffice não conta como visita. */
export const NO_STATS_KEY = "ml-sem-estatisticas";

const excluded = () => {
  try {
    return localStorage.getItem(NO_STATS_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * Vercel Web Analytics (sem cookies). Não contam: as páginas do backoffice e as
 * visitas feitas num browser onde alguém da equipa já entrou no backoffice.
 */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => (new URL(event.url).pathname.includes("/backoffice") || excluded() ? null : event)}
    />
  );
}
