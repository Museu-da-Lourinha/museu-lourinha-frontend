import type { Product } from "@/data/bilheteira";
import { sessionsOn, type IsoDate } from "./availability";

/**
 * Cálculo e validação de uma encomenda. É a mesma função que o servidor vai
 * usar na fase 2 (POST /api/bilheteira/orders): os preços e as regras vêm
 * sempre do catálogo, nunca do browser.
 */

export type OrderRequest = {
  product: string;
  date: IsoDate;
  session: string;
  /** id do bilhete → quantidade */
  quantities: Record<string, number>;
};

export type OrderLine = { ticketId: string; qty: number; unitCents: number; totalCents: number };

export type OrderError =
  | { code: "no-session" }
  | { code: "no-tickets" }
  | { code: "min-qty"; ticketId: string; min: number }
  | { code: "max-qty"; ticketId: string; max: number }
  | { code: "capacity"; max: number }
  /** Com bilhetes pagos: no máximo FREE_PER_PAID gratuitos por cada lugar pago. */
  | { code: "free-ratio"; max: number }
  /** Só bilhetes gratuitos (ex.: jornalista): no máximo FREE_ONLY_MAX lugares. */
  | { code: "free-only"; max: number };

/** Lugares gratuitos numa encomenda sem bilhetes pagos (ex.: um jornalista e um colega). */
export const FREE_ONLY_MAX = 2;
/** Gratuitos (ex.: crianças até aos 5 anos) por cada pessoa com bilhete pago. */
export const FREE_PER_PAID = 3;

export type Quote = { lines: OrderLine[]; totalCents: number; seats: number; errors: OrderError[] };

export function quote(product: Product, req: Omit<OrderRequest, "product">, now: Date = new Date()): Quote {
  const errors: OrderError[] = [];
  const lines: OrderLine[] = [];
  let seats = 0;

  for (const t of product.tickets) {
    const qty = Math.max(0, Math.floor(req.quantities[t.id] ?? 0));
    if (!qty) continue;
    if (qty < t.minQty) errors.push({ code: "min-qty", ticketId: t.id, min: t.minQty });
    if (qty > t.maxQty) errors.push({ code: "max-qty", ticketId: t.id, max: t.maxQty });
    lines.push({ ticketId: t.id, qty, unitCents: t.priceCents, totalCents: qty * t.priceCents });
    seats += qty * t.seats;
  }

  if (!lines.length) errors.push({ code: "no-tickets" });
  // Encomendas só com bilhetes gratuitos ficam confirmadas sem pagamento: sem limites,
  // qualquer pessoa podia esgotar sessões e mandar emails para qualquer endereço.
  // Por isso têm poucos lugares (e um limite diário por email/IP em orders.server.ts).
  const byId = new Map(product.tickets.map((t) => [t.id, t]));
  const seatsOf = (free: boolean) =>
    lines.filter((l) => (l.unitCents === 0) === free).reduce((n, l) => n + l.qty * (byId.get(l.ticketId)?.seats ?? 1), 0);
  const freeSeats = seatsOf(true);
  const paidSeats = seatsOf(false);
  if (paidSeats === 0 && freeSeats > FREE_ONLY_MAX) errors.push({ code: "free-only", max: FREE_ONLY_MAX });
  if (paidSeats > 0 && freeSeats > paidSeats * FREE_PER_PAID) errors.push({ code: "free-ratio", max: paidSeats * FREE_PER_PAID });
  if (!sessionsOn(product, req.date, now).some((s) => s.start === req.session)) errors.push({ code: "no-session" });
  // Lotação total da sessão; as vendas já feitas entram na fase 2 (base de dados).
  if (product.capacity !== null && seats > product.capacity) errors.push({ code: "capacity", max: product.capacity });

  return { lines, totalCents: lines.reduce((s, l) => s + l.totalCents, 0), seats, errors };
}
