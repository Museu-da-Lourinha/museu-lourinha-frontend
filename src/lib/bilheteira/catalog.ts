import { PRODUCTS, type BookingGroup, type Duration, type LocalizedText, type Product } from "@/data/bilheteira";

/**
 * Bilheteira própria ligada? Enquanto não, a página Bilheteira continua com o
 * widget do Regiondo e as páginas de produto não existem (404).
 */
export const OWN_SHOP = process.env.NEXT_PUBLIC_BILHETEIRA === "propria";

export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function productsIn(group: BookingGroup): Product[] {
  return PRODUCTS.filter((p) => p.group === group);
}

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
