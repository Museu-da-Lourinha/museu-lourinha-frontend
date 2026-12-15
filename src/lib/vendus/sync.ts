import type { VendusSnapshot } from "@/lib/db/schema";

/**
 * Sincronização do catálogo nos dois sentidos (site ↔ Vendus), campo a campo.
 *
 * Cada artigo guarda o último estado comum (`vendus_sync`). Em cada sincronização compara-se
 * o site e o Vendus com esse estado: o lado que mudou ganha; se os dois mudaram o mesmo campo,
 * ganha o site (quem guardou no backoffice). Sem estado comum (primeira ligação) ganha o site.
 */

/**
 * Este ambiente é o que fala com o catálogo e o stock do Vendus? Os ambientes do Vercel partilham
 * a mesma conta do Vendus, por isso só um pode sincronizar. Até ao lançamento é o experimento;
 * no lançamento põe-se VENDUS_CATALOG_SYNC=on em produção (e "off" no experimento).
 * Fora do Vercel (local) segue só VENDUS_CATALOG_SYNC.
 */
export function vendusCatalogSync(): boolean {
  const flag = process.env.VENDUS_CATALOG_SYNC;
  if (flag === "on" || flag === "off") return flag === "on";
  return process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "experimento";
}

/** Num ambiente do Vercel que não sincroniza, o site não mexe no Vendus (stock nem produtos). */
export const vendusSyncHere = () => !process.env.VERCEL || vendusCatalogSync();

/** Categorias do Vendus que o site sincroniza. O resto do Vendus (quotas, portes…) fica de fora. */
export const VENDUS_CATEGORY = { loja: "Loja", bilhetes: "Bilhetes" } as const;

export type Side = "site" | "remote";

/** Valor final de um campo e de que lado veio. */
export function merge<T>(site: T, base: T | undefined, remote: T): { value: T; from: Side } {
  if (base === undefined || site !== base) return { value: site, from: "site" };
  if (remote !== base) return { value: remote, from: "remote" };
  return { value: site, from: "site" };
}

export const cents = (gross: string | number | undefined) => Math.round(Number(gross ?? 0) * 100);

export type Snapshot = VendusSnapshot;
