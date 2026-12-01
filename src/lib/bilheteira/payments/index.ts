import { ifthenpay } from "./ifthenpay";
import { mockProvider } from "./mock";
import type { PaymentProvider } from "./types";

export function mockPaymentsEnabled(): boolean {
  return process.env.PAYMENT_PROVIDER === "mock" && process.env.VERCEL_ENV !== "production";
}

export function getPaymentProvider(): PaymentProvider {
  return mockPaymentsEnabled() ? mockProvider : ifthenpay;
}
