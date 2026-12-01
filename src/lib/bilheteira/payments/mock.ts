import type { CreateLinkInput, PaymentLink, PaymentProvider } from "./types";

/**
 * Pagamentos falsos para desenvolvimento (PAYMENT_PROVIDER=mock): o "link de
 * pagamento" é uma página do próprio site que simula a ifthenpay e chama o
 * mesmo código do callback. Nunca ativo em produção.
 */
export const mockProvider: PaymentProvider = {
  name: "mock",
  async createLink(i: CreateLinkInput): Promise<PaymentLink> {
    const base = process.env.SITE_URL ?? "http://localhost:3000";
    const q = new URLSearchParams({ ok: i.successUrl, cancel: i.cancelUrl, amount: String(i.amountCents) });
    return { url: `${base}/${i.locale}/bilheteira/pagamento-teste/${i.orderNumber}?${q}` };
  },
  async disableLink() {},
};
