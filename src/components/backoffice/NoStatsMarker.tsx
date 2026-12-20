"use client";

import { useEffect } from "react";
import { NO_STATS_KEY } from "@/components/site/SiteAnalytics";

/**
 * Marca este browser como da equipa: a partir daqui, as visitas ao site feitas
 * nele não entram nas Estatísticas (ver SiteAnalytics).
 */
export function NoStatsMarker() {
  useEffect(() => {
    try {
      localStorage.setItem(NO_STATS_KEY, "1");
    } catch {}
  }, []);
  return null;
}
