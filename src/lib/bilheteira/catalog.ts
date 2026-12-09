import type { Duration, LocalizedText, Product } from "@/data/bilheteira";
import { SITE_V2 } from "@/lib/features";

/*
 * Funções de apresentação do catálogo (servidor e browser). A leitura da base
 * de dados está em catalog.server.ts.
 */

/**
 * Bilheteira própria ligada? Enquanto não, a página Bilheteira continua com o
 * widget do Regiondo e as páginas de produto não existem (404).
 */
/** Bilheteira própria (senão, widget do Regiondo). Ver src/lib/features.ts. */
export const OWN_SHOP = SITE_V2;

/** Texto no idioma pedido; sem tradução do Museu, mostra o PT. */
export function tx(text: LocalizedText | undefined, locale: string): string {
  if (!text) return "";
  return (locale === "en" && text.en) || text.pt;
}

export function formatPrice(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : "pt-PT", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
}

/** Preço mais baixo acima de zero ("desde 3,00 €"); 0 se todos forem gratuitos. */
export function fromPrice(product: Product): number {
  const paid = product.tickets.map((t) => t.priceCents).filter((c) => c > 0);
  return paid.length ? Math.min(...paid) : 0;
}

export function formatDuration(d: Duration | undefined, locale: string): string {
  if (!d) return "";
  const range = d.min === d.max ? `${d.min}` : `${d.min}–${d.max}`;
  if (d.unit === "min") return `${range} min`;
  if (d.unit === "h") return `${range} h`;
  const one = d.max === 1;
  return locale === "en" ? `${range} ${one ? "day" : "days"}` : `${range} ${one ? "dia" : "dias"}`;
}
