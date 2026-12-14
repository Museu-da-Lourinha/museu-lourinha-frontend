import { siteUrl } from "../site-url";
import type { CreateLinkInput, PaymentLink, PaymentProvider } from "./types";

/**
 * Pagamentos falsos para desenvolvimento (PAYMENT_PROVIDER=mock): o "link de
 * pagamento" é uma página do próprio site que simula a ifthenpay e chama o
 * mesmo código do callback. Nunca ativo em produção (ver mockPaymentsEnabled).
 */
export const mockProvider: PaymentProvider = {
  name: "mock",
  async createLink(i: CreateLinkInput): Promise<PaymentLink> {
    const base = siteUrl();
    const q = new URLSearchParams({ ok: i.successUrl, cancel: i.cancelUrl, amount: String(i.amountCents) });
    return { url: `${base}/${i.locale}/bilheteira/pagamento-teste/${i.orderNumber}?${q}` };
  },
  async disableLink() {},
};
