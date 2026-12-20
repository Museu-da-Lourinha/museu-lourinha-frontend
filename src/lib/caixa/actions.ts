"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePerm, requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog } from "@/lib/db/schema";
import { createPosSale, invoicePosSale, PosSaleRejected, type PosSaleInput } from "./sales.server";
import { addTillMovement, closeTill, startTill, TillRejected } from "./till.server";
import { issueCreditNote, refundPosSale, RefundRejected, type RefundMethod } from "./refunds.server";

/** Ações da caixa da receção. Toda a equipa vende, abre e fecha a caixa; só a administração reembolsa. Tudo fica no audit_log. */

export async function submitPosSale(input: PosSaleInput): Promise<{ error?: string; id?: string }> {
  const staff = await requirePerm("caixa.vender");
  try {
    const s = await createPosSale(input, staff);
    await getDb()
      .insert(auditLog)
      .values({ userId: staff.id, userEmail: staff.email, action: "pos-sale", orderId: null, details: { sale: s.number, total: s.totalCents, method: s.method } });
    revalidatePath("/backoffice/caixa", "layout");
    return { id: s.id };
  } catch (e) {
    if (e instanceof PosSaleRejected) return { error: e.message };
    console.error("[caixa] venda falhou", e);
    return { error: "Não foi possível registar a venda. Tente de novo." };
  }
}

export async function retryPosInvoice(saleId: string) {
  const staff = await requirePerm("caixa.vender", "caixa.vendas");
  const result = await invoicePosSale(saleId);
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "pos-invoice-retry", orderId: null, details: { saleId, result } });
  revalidatePath(`/backoffice/caixa/vendas/${saleId}`);
}

/* ---------- Abertura e fecho de caixa (toda a equipa) ---------- */

export type TillFormState = { error?: string; ok?: string };

/** "12,5" / "12.50" → cêntimos (ou null). */
function cents(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

async function log(action: string, details: unknown) {
  const staff = await requireStaff();
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action, orderId: null, details: details as object });
}

export async function openTillAction(_: TillFormState, form: FormData): Promise<TillFormState> {
  const staff = await requirePerm("caixa.vender", "caixa.sessao");
  const amount = cents(form.get("float"));
  if (amount == null) return { error: "Indique o fundo de caixa (pode ser 0)." };
  try {
    const s = await startTill(amount, staff);
    await log("till-open", { till: s.number, float: amount });
  } catch (e) {
    if (e instanceof TillRejected) return { error: e.message };
    throw e;
  }
  revalidatePath("/backoffice/caixa", "layout");
  return { ok: "Caixa aberta." };
}

export async function tillMovementAction(_: TillFormState, form: FormData): Promise<TillFormState> {
  const staff = await requirePerm("caixa.vender", "caixa.sessao");
  const kind = form.get("kind") === "saida" ? "saida" : "entrada";
  const amount = cents(form.get("amount"));
  if (amount == null || amount <= 0) return { error: "Indique o valor." };
  const reason = String(form.get("reason") ?? "");
  try {
    await addTillMovement(kind, amount, reason, staff);
    await log(`till-${kind}`, { amount, reason: reason.slice(0, 200) });
  } catch (e) {
    if (e instanceof TillRejected) return { error: e.message };
    throw e;
  }
  revalidatePath("/backoffice/caixa", "layout");
  return { ok: kind === "entrada" ? "Entrada registada." : "Saída registada." };
}

export async function closeTillAction(_: TillFormState, form: FormData): Promise<TillFormState> {
  const staff = await requirePerm("caixa.sessao", "caixa.vender");
  const counted = cents(form.get("counted"));
  if (counted == null) return { error: "Indique o numerário contado na gaveta." };
  let id: string;
  try {
    const s = await closeTill(counted, String(form.get("note") ?? ""), staff);
    id = s.id;
    await log("till-close", { till: s.number, counted, expected: s.expectedCents, difference: s.differenceCents });
  } catch (e) {
    if (e instanceof TillRejected) return { error: e.message };
    throw e;
  }
  revalidatePath("/backoffice/caixa", "layout");
  redirect(`/backoffice/caixa/sessoes/${id}?fechada=1`);
}

/* ---------- Reembolsos (administração) ---------- */

export type RefundInput = { lines: { lineId: string; qty: number }[]; method: RefundMethod; reason: string };

export async function refundPosSaleAction(saleId: string, input: RefundInput): Promise<{ error?: string; ok?: string }> {
  const staff = await requirePerm("extra.reembolsos");
  try {
    const n = await refundPosSale(saleId, input, staff);
    await getDb()
      .insert(auditLog)
      .values({ userId: staff.id, userEmail: staff.email, action: "pos-refund", orderId: null, details: { saleId, note: n.number, amount: n.amountCents, method: n.refundMethod } });
  } catch (e) {
    if (e instanceof RefundRejected) return { error: e.message };
    console.error("[caixa] reembolso falhou", e);
    return { error: "Não foi possível registar a devolução. Tente de novo." };
  }
  revalidatePath("/backoffice/caixa", "layout");
  return { ok: "Devolução registada." };
}

export async function retryCreditNoteAction(noteId: string, back: string) {
  const staff = await requirePerm("extra.reembolsos");
  const result = await issueCreditNote(noteId);
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "credit-note-retry", orderId: null, details: { noteId, result } });
  revalidatePath(back.startsWith("/backoffice/") ? back : "/backoffice/caixa");
}
