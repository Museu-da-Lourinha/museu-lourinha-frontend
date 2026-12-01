"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { requireAdmin, requireStaff, type Staff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, orderLines, orders, tickets } from "@/lib/db/schema";
import { sendTicketsEmail } from "@/lib/bilheteira/orders.server";
import { lisbonToday } from "@/lib/bilheteira/availability";

/** Ações do backoffice. Cada uma verifica a sessão e fica registada no audit_log. */

async function audit(staff: Staff, action: string, orderId: string | null, details?: unknown) {
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action, orderId, details: details ?? null });
}

/* ---------- Sessão ---------- */

export async function signIn(_: unknown, form: FormData): Promise<{ error?: string }> {
  try {
    await getAuth().api.signInEmail({
      body: { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") },
      headers: await headers(),
    });
  } catch {
    return { error: "Email ou password errados." };
  }
  redirect("/backoffice");
}

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/backoffice/login");
}

/* ---------- Check-in ---------- */

export type CheckInResult =
  | { status: "ok" | "already" | "other-day" | "void" | "unknown" | "not-paid"; code: string;
      ticketName?: string; orderId?: string; orderNumber?: number; buyerName?: string; buyerNif?: string | null;
      productName?: string; visitDate?: string; session?: string; usedAt?: string | null; usedBy?: string | null;
      orderTickets?: { total: number; used: number } };

export async function checkIn(rawCode: string, opts: { force?: boolean } = {}): Promise<CheckInResult> {
  const staff = await requireStaff();
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const db = getDb();
  const [row] = await db
    .select({ t: tickets, o: orders })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(eq(tickets.code, code));
  if (!row) return { status: "unknown", code };

  const { t, o } = row;
  const base = {
    code, orderId: o.id, orderNumber: o.number, buyerName: o.buyerName, buyerNif: o.buyerNif, productName: o.productName,
    visitDate: o.visitDate, session: o.sessionStart, usedAt: t.usedAt?.toISOString() ?? null, usedBy: t.usedBy,
  };
  const lineTickets = await db.select({ status: tickets.status }).from(tickets).where(eq(tickets.orderId, o.id));
  const counts = { total: lineTickets.filter((x) => x.status !== "void").length, used: lineTickets.filter((x) => x.status === "used").length };
  const [line] = await db.select({ name: orderLines.ticketName }).from(orderLines).where(eq(orderLines.id, t.orderLineId));
  const withName = { ...base, ticketName: line?.name, orderTickets: counts };

  if (o.status !== "paid") return { status: o.status === "refunded" ? "void" : "not-paid", ...withName };
  if (t.status === "void") return { status: "void", ...withName };
  if (t.status === "used") return { status: "already", ...withName };
  if (o.visitDate !== lisbonToday().date && !opts.force) return { status: "other-day", ...withName };

  const now = new Date();
  const updated = await db
    .update(tickets)
    .set({ status: "used", usedAt: now, usedBy: staff.email })
    .where(and(eq(tickets.id, t.id), eq(tickets.status, "valid")))
    .returning({ id: tickets.id });
  if (!updated.length) return { status: "already", ...withName };
  await audit(staff, "checkin", o.id, { code, force: !!opts.force });
  return { status: "ok", ...withName, usedAt: now.toISOString(), usedBy: staff.email, orderTickets: { ...counts, used: counts.used + 1 } };
}

export async function undoCheckIn(code: string) {
  const staff = await requireStaff();
  const db = getDb();
  const [t] = await db
    .update(tickets)
    .set({ status: "valid", usedAt: null, usedBy: null })
    .where(and(eq(tickets.code, code), eq(tickets.status, "used")))
    .returning();
  if (t) await audit(staff, "checkin-undo", t.orderId, { code });
  revalidatePath("/backoffice", "layout");
}

/* ---------- Encomendas ---------- */

export async function markInvoiced(orderId: string, form: FormData) {
  const staff = await requireStaff();
  const ref = String(form.get("invoiceRef") ?? "").trim().slice(0, 60);
  if (!ref) return;
  await getDb().update(orders).set({ invoiceRef: ref, invoicedAt: new Date() }).where(eq(orders.id, orderId));
  await audit(staff, "invoice", orderId, { ref });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

export async function resendTicketEmail(orderId: string) {
  const staff = await requireStaff();
  const ok = await sendTicketsEmail(orderId, { force: true });
  await audit(staff, "email-resend", orderId, { ok });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

export async function resolveAttention(orderId: string) {
  const staff = await requireAdmin();
  await getDb().update(orders).set({ needsAttention: false }).where(eq(orders.id, orderId));
  await audit(staff, "attention-resolved", orderId);
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

/**
 * Anula uma encomenda paga (reembolso). Os bilhetes ficam anulados e os lugares
 * libertados. O dinheiro devolve-se no backoffice da ifthenpay (MB WAY/cartão)
 * ou por transferência (Multibanco); quando houver chaves, passa a chamar a API Refund.
 */
export async function refundOrder(orderId: string, form: FormData) {
  const staff = await requireAdmin();
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (!reason) return;
  const db = getDb();
  await db.transaction(async (t) => {
    await t.update(orders).set({ status: "refunded", needsAttention: false }).where(and(eq(orders.id, orderId), eq(orders.status, "paid")));
    await t.update(tickets).set({ status: "void" }).where(and(eq(tickets.orderId, orderId), eq(tickets.status, "valid")));
  });
  await audit(staff, "refund", orderId, { reason });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

/* ---------- Utilizadores (administração) ---------- */

export async function createStaffUser(_: unknown, form: FormData): Promise<{ error?: string; ok?: string }> {
  const staff = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = form.get("role") === "admin" ? "admin" : "user";
  if (!email || !name || password.length < 10) return { error: "Preencha nome, email e uma password com pelo menos 10 caracteres." };
  try {
    await getAuth().api.createUser({ body: { email, name, password, role }, headers: await headers() });
  } catch (e) {
    return { error: `Não foi possível criar: ${(e as Error).message}` };
  }
  await audit(staff, "user-create", null, { email, role });
  revalidatePath("/backoffice/utilizadores");
  return { ok: `Conta criada para ${email}.` };
}

export async function setStaffRole(userId: string, role: "admin" | "user") {
  const staff = await requireAdmin();
  if (userId === staff.id) return;
  await getAuth().api.setRole({ body: { userId, role }, headers: await headers() });
  await audit(staff, "user-role", null, { userId, role });
  revalidatePath("/backoffice/utilizadores");
}

export async function setStaffBlocked(userId: string, blocked: boolean) {
  const staff = await requireAdmin();
  if (userId === staff.id) return;
  const h = await headers();
  if (blocked) await getAuth().api.banUser({ body: { userId }, headers: h });
  else await getAuth().api.unbanUser({ body: { userId }, headers: h });
  await audit(staff, blocked ? "user-block" : "user-unblock", null, { userId });
  revalidatePath("/backoffice/utilizadores");
}

export async function resetStaffPassword(userId: string, form: FormData) {
  const staff = await requireAdmin();
  const newPassword = String(form.get("password") ?? "");
  if (newPassword.length < 10) return;
  await getAuth().api.setUserPassword({ body: { userId, newPassword }, headers: await headers() });
  await audit(staff, "user-password", null, { userId });
  revalidatePath("/backoffice/utilizadores");
}
