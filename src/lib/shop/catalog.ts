import type { ShopArea } from "@/lib/db/schema";

/** Constantes e utilitários da Loja Online (servidor e cliente). */

/** Abaixo ou igual a isto, o stock aparece como "baixo" (passa para Definições na Fase 4). */
export const LOW_STOCK = 3;

export const AREAS: { value: ShopArea | ""; label: string }[] = [
  { value: "", label: "Sem cor de área" },
  { value: "a-pal", label: "Paleontologia (azulão)" },
  { value: "a-arq", label: "Arqueologia (grená)" },
  { value: "a-etn", label: "Etnografia (laranja)" },
  { value: "a-jar", label: "Jardim Jurássico (floresta)" },
];
export const isArea = (v: string): v is ShopArea =>
  ["a-pal", "a-arq", "a-etn", "a-jar"].includes(v);

/** Taxas de IVA em Portugal continental. */
export const VAT_RATES = [23, 13, 6, 0];

export const STOCK_REASONS: {
  value: string;
  label: string;
  sign: 1 | -1 | 0;
}[] = [
  { value: "entrada", label: "Entrada (chegou mercadoria)", sign: 1 },
  { value: "venda-loja", label: "Venda na loja física", sign: -1 },
  { value: "quebra", label: "Quebra / oferta / perda", sign: -1 },
  { value: "acerto", label: "Acerto de inventário", sign: 0 },
];
export const REASON_LABEL: Record<string, string> = {
  ...Object.fromEntries(
    STOCK_REASONS.map((r) => [r.value, r.label.replace(/ \(.*\)$/, "")]),
  ),
  inicial: "Stock inicial",
  "venda-online": "Venda online",
  libertacao: "Encomenda online não paga (stock devolvido)",
  vendus: "Stock lido do Vendus",
  devolucao: "Devolução na caixa",
};

/**
 * Referência de um artigo vendável (produto sem variantes, ou variante) no Vendus e nas faturas.
 * É a ligação ao produto do Vendus: a SKU do próprio artigo ou, sem ela, "loja-" + id.
 * Uma variante nunca usa a SKU do produto (as variantes ficariam todas com a mesma).
 */
export const vendusRef = (sku: string | null | undefined, unitId: string) => (sku?.trim() || `loja-${unitId.slice(0, 8)}`).slice(0, 30);

/** "12,50" · "12.5" · "12" → 1250. Vazio → null. Inválido → NaN. */
export function parseEuro(raw: string): number | null {
  const v = raw.trim().replace(/\s|€/g, "").replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && /^\d+(\.\d{1,2})?$/.test(v)
    ? Math.round(n * 100)
    : NaN;
}

/** 1250 → "12,50" (para os campos de preço). */
export const centsToInput = (c: number | null | undefined) =>
  c == null ? "" : (c / 100).toFixed(2).replace(".", ",");

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

/** Promoção em vigor na data (AAAA-MM-DD, hora de Lisboa). */
export function saleActive(
  p: {
    salePriceCents: number | null;
    saleFrom: string | null;
    saleUntil: string | null;
  },
  today: string,
) {
  return (
    p.salePriceCents != null &&
    (!p.saleFrom || p.saleFrom <= today) &&
    (!p.saleUntil || p.saleUntil >= today)
  );
}
