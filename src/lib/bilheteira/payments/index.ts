import { ifthenpay } from "./ifthenpay";
import { mockProvider } from "./mock";
import type { PaymentProvider } from "./types";

/**
 * Pagamentos falsos: só em desenvolvimento local. Nunca em nenhuma deployment da
 * Vercel (produção ou preview), mesmo que alguém defina PAYMENT_PROVIDER=mock:
 * uma preview ligada à base de dados real daria bilhetes válidos sem pagar.
 */
export function mockPaymentsEnabled(): boolean {
  return process.env.PAYMENT_PROVIDER === "mock" && !process.env.VERCEL && process.env.NODE_ENV !== "production";
}

export function getPaymentProvider(): PaymentProvider {
  return mockPaymentsEnabled() ? mockProvider : ifthenpay;
}
