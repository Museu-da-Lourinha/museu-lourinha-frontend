import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { memberPayments, members } from "@/lib/db/schema";
import { validNif } from "@/lib/bilheteira/invoice.server";
import { createDocument, findDocument, vendusConfig, type VendusDocument } from "@/lib/vendus/client";
import { TIER_LABEL } from "./tiers";

/**
 * Fatura-Recibo automática no Vendus para as quotas pagas online (ifthenpay).
 * As quotas pagas na receção são faturadas lá, como até agora.
 *
 * Mesmas regras das encomendas da bilheteira (lib/bilheteira/invoice.server.ts): trinco
 * contra emissões em paralelo, `tx_id` e procura pela referência externa antes de repetir.
 * Liga-se com o Vendus e, em modo normal, só com VENDUS_QUOTA_TAX definido.
 */

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

export function quotaInvoicingEnabled(): boolean {
  const cfg = vendusConfig();
  return Boolean(cfg?.quotaTax);
}

const euros = (cents: number) => Math.round(cents) / 100;

export async function invoiceQuotaPayment(paymentId: string): Promise<"issued" | "skipped" | "failed"> {
  const cfg = vendusConfig();
  const tax = cfg?.quotaTax;
  if (!cfg || !tax) return "skipped";
  const db = getDb();

  const [p] = await db
    .update(memberPayments)
    .set({ invoiceLockedAt: new Date() })
    .where(
      and(
        eq(memberPayments.id, paymentId),
        eq(memberPayments.status, "paid"),
        gt(memberPayments.amountCents, 0),
        isNull(memberPayments.invoiceRef),
        or(isNull(memberPayments.invoiceLockedAt), lt(memberPayments.invoiceLockedAt, sql`now() - make_interval(mins => ${LOCK_MINUTES})`)),
      ),
    )
    .returning();
  if (!p) return "skipped";

  const ref = String(p.number);
  try {
    const [m] = await db.select().from(members).where(eq(members.id, p.memberId));
    if (!m) throw new Error("sócio não encontrado");

    let doc: VendusDocument | null = p.invoiceAttempts > 0 ? await findDocument(cfg, ref) : null;
    if (!doc) {
      const pid = (p.paymentMethod && cfg.paymentIds[p.paymentMethod]) || cfg.paymentIds["*"];
      const nif = validNif(m.nif) ? m.nif : undefined;
      const email = m.email ?? undefined;
      doc = await createDocument(cfg, {
        type: "FR",
        external_reference: ref,
        tx_id: `quota-${ref}`,
        items: [
          {
            reference: `quota-${m.tier}`,
            title: `Quota ${p.year} · ${TIER_LABEL[m.tier]}${m.number ? ` · Sócio n.º ${m.number}` : ""}`.slice(0, 120),
            qty: 1,
            gross_price: euros(p.amountCents),
            type_id: "S",
            tax_id: tax.id,
            ...(tax.exemption ? { tax_exemption: tax.exemption } : {}),
          },
        ],
        ...(pid ? { payments: [{ id: pid, amount: euros(p.amountCents) }] } : {}),
        // O Vendus envia a fatura por email. Sem NIF válido: consumidor final (com nome, que o
        // Vendus exige quando não há NIF).
        client: {
          name: m.name,
          ...(nif ? { fiscal_id: nif } : {}),
          ...(email ? { email, send_email: "yes" as const } : { send_email: "no" as const }),
        },
      });
    }

    await db
      .update(memberPayments)
      .set({
        invoiceRef: doc.number,
        invoicedAt: new Date(),
        vendusDocumentId: doc.id,
        invoiceError: null,
        invoiceAttempts: p.invoiceAttempts + 1,
        invoiceLockedAt: null,
      })
      .where(eq(memberPayments.id, p.id));
    return "issued";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[socios] fatura da quota no Vendus falhou", p.number, msg);
    await db
      .update(memberPayments)
      .set({ invoiceError: msg.slice(0, 500), invoiceAttempts: p.invoiceAttempts + 1, invoiceLockedAt: null })
      .where(eq(memberPayments.id, p.id));
    return "failed";
  }
}

/** Faturas de quotas por emitir (últimos 7 dias, até 5 tentativas). */
export async function retryQuotaInvoices(): Promise<number> {
  if (!quotaInvoicingEnabled()) return 0;
  const due = await getDb()
    .select({ id: memberPayments.id })
    .from(memberPayments)
    .where(
      and(
        eq(memberPayments.status, "paid"),
        gt(memberPayments.amountCents, 0),
        isNull(memberPayments.invoiceRef),
        lt(memberPayments.invoiceAttempts, MAX_ATTEMPTS),
        lt(memberPayments.paidAt, sql`now() - interval '2 minutes'`),
        gt(memberPayments.paidAt, sql`now() - interval '7 days'`),
      ),
    )
    .limit(50);
  let n = 0;
  for (const p of due) if ((await invoiceQuotaPayment(p.id)) === "issued") n++;
  return n;
}
