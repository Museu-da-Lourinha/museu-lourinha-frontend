import { ifthenpay } from "./ifthenpay";
import { mockProvider } from "./mock";
import type { PaymentProvider } from "./types";

/** Endpoint Neon da base de dados do Museu (produção). Nunca com pagamentos falsos. */
const MAIN_DB_ENDPOINT = "ep-gentle-haze";

/**
 * Pagamentos falsos (página "pagamento-teste"):
 * - em desenvolvimento local, com PAYMENT_PROVIDER=mock;
 * - no site de testes "experimento" (preview da Vercel desse ramo), para o Museu
 *   testar compras sem chaves da ifthenpay. Tem base de dados própria (Neon).
 * Nunca em produção nem noutras previews, e nunca ligado à base de dados do Museu:
 * daria bilhetes, quotas e encomendas pagas sem pagar.
 */
export function mockPaymentsEnabled(): boolean {
  if ((process.env.DATABASE_URL ?? "").includes(MAIN_DB_ENDPOINT)) return false;
  if (process.env.VERCEL)
    return process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "experimento";
  return process.env.PAYMENT_PROVIDER === "mock" && process.env.NODE_ENV !== "production";
}

export function getPaymentProvider(): PaymentProvider {
  return mockPaymentsEnabled() ? mockProvider : ifthenpay;
}
