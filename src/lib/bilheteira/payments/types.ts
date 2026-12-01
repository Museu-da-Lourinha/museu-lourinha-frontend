export type CreateLinkInput = {
  /** Número da encomenda (só algarismos). */
  orderNumber: number;
  amountCents: number;
  description: string;
  locale: string;
  /** Último dia em que o link aceita pagamentos (YYYY-MM-DD, Lisboa). */
  expiresOn: string;
  successUrl: string;
  errorUrl: string;
  cancelUrl: string;
  closeUrl: string;
};

export type PaymentLink = { url: string; pin?: string };

/** Fornecedor de pagamentos (ifthenpay em produção, mock em desenvolvimento). */
export interface PaymentProvider {
  name: string;
  createLink(input: CreateLinkInput): Promise<PaymentLink>;
  /** Desativa um link (encomenda expirada/cancelada). Falhas não são fatais. */
  disableLink(url: string): Promise<void>;
}

/** Pagamento confirmado, normalizado (callback ou reconciliação). */
export type ConfirmedPayment = {
  orderNumber: number;
  amountCents: number;
  method: string | null;
  paidAtRaw: string | null;
};

export function toEuros(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** "21.50" / "21,50" / 21.5 → 2150 (null se não for um valor válido). */
export function parseEuros(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
