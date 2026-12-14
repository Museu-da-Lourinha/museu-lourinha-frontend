/**
 * Loja online: carrinho e checkout (tipos e regras partilhados entre o browser e o servidor).
 * Os preços, o stock e os portes calculam-se sempre no servidor (quote).
 */

export type CartItem = { productId: string; variantId: string | null; qty: number };

export const MAX_QTY_PER_LINE = 20;
export const MAX_LINES = 40;

export type Delivery = "envio" | "levantamento";

export type QuoteInput = {
  items: CartItem[];
  delivery: Delivery;
  country?: string;
  postalCode?: string;
};

export type QuoteLine = {
  key: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: { pt: string; en: string | null };
  variant: { pt: string; en: string | null } | null;
  image: string | null;
  sku: string | null;
  unitCents: number;
  qty: number;
  totalCents: number;
  stock: number;
  vatRate: number;
  weightGrams: number;
  alcohol: boolean;
  pickupOnly: boolean;
};

export type ShippingProblem = "need-address" | "postal-code" | "pickup-only" | "alcohol-abroad" | "no-weight" | "no-zone" | "no-rate";

export type QuoteShipping =
  | { ok: true; cents: number; zone: { pt: string; en: string | null } | null; free: boolean }
  | { ok: false; problem: ShippingProblem };

export type QuoteError =
  | { code: "empty" }
  | { code: "unavailable"; key: string }
  | { code: "stock"; key: string; left: number };

export type Quote = {
  lines: QuoteLine[];
  itemsCents: number;
  weightGrams: number;
  alcohol: boolean;
  pickupOnly: boolean;
  shipping: QuoteShipping;
  totalCents: number | null;
  errors: QuoteError[];
};

export const lineKey = (i: { productId: string; variantId: string | null }) => `${i.productId}|${i.variantId ?? ""}`;

/** Código postal português: 1234-567 (aceita sem hífen). */
export const PT_POSTAL = /^\d{4}-?\d{3}$/;

/** Região dos CTT pelo código postal: 9000–9499 Madeira, 9500–9999 Açores, resto Continente. */
export function ptRegion(postalCode: string): "continente" | "acores" | "madeira" | null {
  const v = postalCode.trim();
  if (!PT_POSTAL.test(v)) return null;
  const n = Number(v.slice(0, 4));
  if (n >= 9500) return "acores";
  if (n >= 9000) return "madeira";
  return "continente";
}
