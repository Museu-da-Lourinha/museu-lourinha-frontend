"use server";

import { randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { ALL_PERMS } from "@/lib/backoffice/nav";
import { LINK_HOURS, createPasswordToken, sendPasswordLinkEmail } from "@/lib/auth/password-links";
import { type Role, type Staff, VIEW_AS_COOKIE, asRole, requireAdmin, requireDeveloper, requirePerm, requireSignedIn } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, orderLines, orders, tickets, user as staffUser } from "@/lib/db/schema";
import { sendTicketsEmail } from "@/lib/bilheteira/orders.server";
import { invoiceOrder } from "@/lib/bilheteira/invoice.server";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { creditOrder } from "@/lib/caixa/refunds.server";

/** Ações do backoffice. Cada uma verifica a sessão e fica registada no audit_log. */

async function audit(staff: Staff, action: string, orderId: string | null, details?: unknown) {
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action, orderId, details: details ?? null });
}

/* ---------- Sessão ---------- */

/** Tentativas falhadas permitidas em 15 minutos (por email e por IP) antes de bloquear. */
const LOGIN_WINDOW_MIN = 15;
const LOGIN_MAX_PER_EMAIL = 5;
const LOGIN_MAX_PER_IP = 20;

export async function signIn(_: unknown, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "?";
  const db = getDb();
  const [f] = await db
    .select({
      byEmail: sql<number>`count(*) filter (where ${auditLog.userEmail} = ${email})::int`,
      byIp: sql<number>`count(*) filter (where ${auditLog.details}->>'ip' = ${ip})::int`,
    })
    .from(auditLog)
    .where(and(eq(auditLog.action, "login-failed"), gt(auditLog.createdAt, sql`now() - make_interval(mins => ${LOGIN_WINDOW_MIN})`)));
  if ((f?.byEmail ?? 0) >= LOGIN_MAX_PER_EMAIL || (f?.byIp ?? 0) >= LOGIN_MAX_PER_IP)
    return { error: `Demasiadas tentativas falhadas. Tente de novo dentro de ${LOGIN_WINDOW_MIN} minutos.` };
  try {
    await getAuth().api.signInEmail({ body: { email, password: String(form.get("password") ?? "") }, headers: h });
  } catch {
    await db.insert(auditLog).values({ action: "login-failed", userEmail: email, details: { ip } });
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
  const staff = await requirePerm("bilheteira.checkin", "bilheteira.encomendas");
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

/** Minutos em que a receção ainda pode anular uma entrada (enganos); depois, só a administração. */
const UNDO_CHECKIN_MIN = 15;

export async function undoCheckIn(code: string) {
  const staff = await requirePerm("bilheteira.checkin", "bilheteira.encomendas");
  const db = getDb();
  const [t] = await db
    .update(tickets)
    .set({ status: "valid", usedAt: null, usedBy: null })
    .where(
      and(
        eq(tickets.code, code),
        eq(tickets.status, "used"),
        staff.can("extra.checkin") ? undefined : gt(tickets.usedAt, sql`now() - make_interval(mins => ${UNDO_CHECKIN_MIN})`),
      ),
    )
    .returning();
  if (t) await audit(staff, "checkin-undo", t.orderId, { code });
  revalidatePath("/backoffice", "layout");
}

/* ---------- Encomendas ---------- */

export async function markInvoiced(orderId: string, form: FormData) {
  const staff = await requirePerm("bilheteira.encomendas");
  const ref = String(form.get("invoiceRef") ?? "").trim().slice(0, 60);
  if (!ref) return;
  await getDb().update(orders).set({ invoiceRef: ref, invoicedAt: new Date() }).where(eq(orders.id, orderId));
  await audit(staff, "invoice", orderId, { ref });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

/** Emite já a fatura no Vendus (quando a emissão automática falhou). */
export async function issueInvoice(orderId: string) {
  const staff = await requirePerm("bilheteira.encomendas");
  const result = await invoiceOrder(orderId);
  await audit(staff, "invoice-vendus", orderId, { result });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

export async function resendTicketEmail(orderId: string) {
  const staff = await requirePerm("bilheteira.encomendas");
  // No máximo um reenvio por encomenda a cada 5 minutos (evita encher a caixa do cliente).
  const [recent] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(auditLog)
    .where(and(eq(auditLog.action, "email-resend"), eq(auditLog.orderId, orderId), gt(auditLog.createdAt, sql`now() - interval '5 minutes'`)));
  if ((recent?.n ?? 0) > 0) return;
  const ok = await sendTicketsEmail(orderId, { force: true });
  await audit(staff, "email-resend", orderId, { ok });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

export async function resolveAttention(orderId: string) {
  const staff = await requirePerm("extra.problemas");
  await getDb().update(orders).set({ needsAttention: false }).where(eq(orders.id, orderId));
  await audit(staff, "attention-resolved", orderId);
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

/**
 * Anula uma encomenda paga (reembolso). Os bilhetes ficam anulados e os lugares
 * libertados e, se havia fatura, é emitida a nota de crédito no Vendus. O dinheiro
 * devolve-se no backoffice da ifthenpay (MB WAY/cartão) ou por transferência (Multibanco);
 * quando houver chaves, passa a chamar a API Refund.
 */
export async function refundOrder(orderId: string, form: FormData) {
  const staff = await requirePerm("extra.reembolsos");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  if (!reason) return;
  const db = getDb();
  // Vendas da receção: reembolsam-se na própria venda (por linhas, com o stock e a caixa).
  const [o] = await db.select({ posSaleId: orders.posSaleId }).from(orders).where(eq(orders.id, orderId));
  if (!o || o.posSaleId) return;
  const done = await db.transaction(async (t) => {
    const [r] = await t
      .update(orders)
      .set({ status: "refunded", needsAttention: false })
      .where(and(eq(orders.id, orderId), eq(orders.status, "paid")))
      .returning({ id: orders.id });
    if (!r) return false;
    await t.update(tickets).set({ status: "void" }).where(and(eq(tickets.orderId, orderId), eq(tickets.status, "valid")));
    return true;
  });
  if (!done) return;
  // Nota de crédito no Vendus, se a encomenda foi faturada.
  const note = await creditOrder(orderId, reason, staff);
  await audit(staff, "refund", orderId, { reason, creditNote: note?.number ?? null });
  revalidatePath(`/backoffice/bilheteira/encomendas/${orderId}`);
}

/* ---------- Utilizadores (administração) ---------- */

export async function createStaffUser(_: unknown, form: FormData): Promise<{ error?: string; ok?: string }> {
  const staff = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();
  const temporary = String(form.get("password") ?? "");
  const role = asRole(String(form.get("role") ?? ""));
  if (!email || !name) return { error: "Preencha o nome e o email." };
  if (role === "developer" && staff.realRole !== "developer") return { error: "Só o Desenvolvimento pode criar contas de Desenvolvimento." };
  if (temporary && temporary.length < 10) return { error: "A password temporária tem de ter pelo menos 10 caracteres (ou deixe em branco para enviar um convite)." };
  // Sem password temporária: a conta fica com uma password aleatória que ninguém conhece,
  // e a pessoa recebe um convite por email para escolher a sua.
  const invite = !temporary;
  const password = temporary || randomBytes(24).toString("base64url");
  let userId: string;
  try {
    const created = await getAuth().api.createUser({ body: { email, name, password, role }, headers: await headers() });
    userId = created.user.id;
    // A password temporária é dada pelo administrador: a pessoa escolhe a sua no primeiro login.
    if (!invite) await getDb().update(staffUser).set({ mustChangePassword: true }).where(eq(staffUser.id, userId));
  } catch (e) {
    return { error: `Não foi possível criar: ${(e as Error).message}` };
  }
  await audit(staff, "user-create", null, { email, role, invite });
  revalidatePath("/backoffice/utilizadores");
  let mailFailed = false;
  if (invite) {
    try {
      await sendPasswordLinkEmail({ name, email }, await createPasswordToken(userId, LINK_HOURS.invite), "invite");
    } catch (e) {
      console.error("[backoffice] convite não enviado:", (e as Error).message);
      mailFailed = true;
    }
  }
  // Acesso por áreas: a seguir escolhem-se as áreas (a conta nova não tem nenhuma).
  if (role === "user") redirect(`/backoffice/utilizadores/${userId}/acessos?novo=${mailFailed ? "falhou" : invite ? "convite" : "temp"}`);
  if (mailFailed) return { error: `Conta criada, mas o email de convite falhou. Use "Enviar link" outra vez ou defina uma password temporária.` };
  if (!invite) return { ok: `Conta criada para ${email}. No primeiro login vai ter de escolher uma password nova.` };
  return { ok: `Conta criada. ${email} recebeu um email para escolher a password (válido ${LINK_HOURS.invite} horas).` };
}

/** Áreas do backoffice a que uma conta com acesso por áreas tem acesso. */
export async function saveStaffPermissions(userId: string, form: FormData) {
  const staff = await requireAdmin();
  if (!(await canManage(staff, userId))) return;
  const allowed = new Set(ALL_PERMS);
  const perms = [...new Set(form.getAll("perm").map(String))].filter((p) => allowed.has(p));
  const [u] = await getDb().update(staffUser).set({ permissions: perms }).where(eq(staffUser.id, userId)).returning({ name: staffUser.name });
  await audit(staff, "user-permissions", null, { userId, perms });
  revalidatePath("/backoffice/utilizadores");
  redirect(`/backoffice/utilizadores?acessos=${encodeURIComponent(u?.name ?? "")}`);
}

/** Contas de Desenvolvimento só são geridas por quem é Desenvolvimento. */
async function canManage(staff: Staff, userId: string): Promise<boolean> {
  if (userId === staff.id) return false;
  if (staff.realRole === "developer") return true;
  const [u] = await getDb().select({ role: staffUser.role }).from(staffUser).where(eq(staffUser.id, userId));
  return Boolean(u) && asRole(u.role) !== "developer";
}

export async function setStaffRole(userId: string, role: Role) {
  const staff = await requireAdmin();
  if (!(await canManage(staff, userId))) return;
  if (role === "developer" && staff.realRole !== "developer") return;
  await getAuth().api.setRole({ body: { userId, role }, headers: await headers() });
  await audit(staff, "user-role", null, { userId, role });
  revalidatePath("/backoffice/utilizadores");
  // Acesso por áreas: a seguir escolhem-se as áreas.
  if (role === "user") redirect(`/backoffice/utilizadores/${userId}/acessos`);
}

export async function setStaffBlocked(userId: string, blocked: boolean) {
  const staff = await requireAdmin();
  if (!(await canManage(staff, userId))) return;
  const h = await headers();
  if (blocked) await getAuth().api.banUser({ body: { userId }, headers: h });
  else await getAuth().api.unbanUser({ body: { userId }, headers: h });
  await audit(staff, blocked ? "user-block" : "user-unblock", null, { userId });
  revalidatePath("/backoffice/utilizadores");
}

/**
 * "Ver como" (só Desenvolvimento): o backoffice passa a comportar-se como a
 * Administração ("admin") ou como uma pessoa ("u:<id>": menu, páginas e ações com as
 * permissões dela). "developer" volta à vista completa.
 */
export async function setViewAs(view: string) {
  await requireDeveloper();
  const jar = await cookies();
  if (view !== "admin" && !/^u:[\w-]+$/.test(view)) jar.delete(VIEW_AS_COOKIE);
  else
    jar.set(VIEW_AS_COOKIE, view, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
  redirect("/backoffice");
}

export async function resetStaffPassword(userId: string, form: FormData) {
  const staff = await requireAdmin();
  if (userId !== staff.id && !(await canManage(staff, userId))) return;
  const newPassword = String(form.get("password") ?? "");
  if (newPassword.length < 10) return;
  const h = await headers();
  await getAuth().api.setUserPassword({ body: { userId, newPassword }, headers: h });
  // Password dada pelo administrador: a pessoa escolhe uma nova no próximo login, e as sessões
  // abertas noutros computadores terminam (a não ser que seja a própria conta do administrador).
  if (userId !== staff.id) {
    await getDb().update(staffUser).set({ mustChangePassword: true }).where(eq(staffUser.id, userId));
    await getAuth().api.revokeUserSessions({ body: { userId }, headers: h });
  }
  await audit(staff, "user-password", null, { userId });
  revalidatePath("/backoffice/utilizadores");
  redirect("/backoffice/utilizadores?temp=1");
}

/** Envia à pessoa um link para escolher uma nova password (o administrador nunca a conhece). */
export async function sendStaffPasswordLink(userId: string): Promise<void> {
  const staff = await requireAdmin();
  if (!(await canManage(staff, userId))) return;
  const [u] = await getDb().select().from(staffUser).where(eq(staffUser.id, userId));
  if (!u || u.banned) return;
  await sendPasswordLinkEmail(u, await createPasswordToken(u.id, LINK_HOURS.admin), "admin");
  await audit(staff, "user-password-link", null, { userId });
  redirect(`/backoffice/utilizadores?link=${encodeURIComponent(u.email)}`);
}

/* ---------- Esqueci-me da password (sem sessão) ---------- */

const RESET_WINDOW_MIN = 60;
const RESET_MAX_PER_EMAIL = 3;
const RESET_MAX_PER_IP = 10;

/**
 * Pede o link para repor a password. A resposta é sempre a mesma, exista ou não a conta,
 * para não revelar que emails têm acesso ao backoffice. Limite: 3 pedidos por email e
 * 10 por IP numa hora.
 */
export async function requestStaffPasswordReset(_: unknown, form: FormData): Promise<{ sent?: boolean; error?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!email.includes("@")) return { error: "Indique o seu email." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "?";
  const db = getDb();
  const [f] = await db
    .select({
      byEmail: sql<number>`count(*) filter (where ${auditLog.userEmail} = ${email})::int`,
      byIp: sql<number>`count(*) filter (where ${auditLog.details}->>'ip' = ${ip})::int`,
    })
    .from(auditLog)
    .where(and(eq(auditLog.action, "password-reset-request"), gt(auditLog.createdAt, sql`now() - make_interval(mins => ${RESET_WINDOW_MIN})`)));
  await db.insert(auditLog).values({ action: "password-reset-request", userEmail: email, details: { ip } });
  if ((f?.byEmail ?? 0) < RESET_MAX_PER_EMAIL && (f?.byIp ?? 0) < RESET_MAX_PER_IP) {
    try {
      await getAuth().api.requestPasswordReset({ body: { email }, headers: h });
    } catch (e) {
      console.error("[backoffice] pedido de reposição de password falhou:", (e as Error).message);
    }
  }
  return { sent: true };
}

/** Define a nova password a partir do link do email. */
export async function resetStaffPasswordWithToken(_: unknown, form: FormData): Promise<{ error?: string }> {
  const token = String(form.get("token") ?? "");
  const newPassword = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (!token) return { error: "Link inválido. Peça um novo." };
  if (newPassword.length < 10) return { error: "A nova password tem de ter pelo menos 10 caracteres." };
  if (newPassword !== confirm) return { error: "As duas passwords não são iguais." };
  try {
    await getAuth().api.resetPassword({ body: { newPassword, token }, headers: await headers() });
  } catch {
    return { error: "Este link já foi usado ou expirou. Peça um novo." };
  }
  redirect("/backoffice/login?password=reposta");
}

/* ---------- A minha password (qualquer utilizador) ---------- */

export async function changeOwnPassword(_: unknown, form: FormData): Promise<{ error?: string }> {
  const staff = await requireSignedIn();
  const currentPassword = String(form.get("current") ?? "");
  const newPassword = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (newPassword.length < 10) return { error: "A nova password tem de ter pelo menos 10 caracteres." };
  if (newPassword !== confirm) return { error: "As duas passwords novas não são iguais." };
  if (newPassword === currentPassword) return { error: "A nova password tem de ser diferente da atual." };
  try {
    // Termina as sessões noutros computadores; esta continua aberta.
    await getAuth().api.changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: await headers() });
  } catch {
    return { error: "A password atual está errada." };
  }
  await getDb().update(staffUser).set({ mustChangePassword: false }).where(eq(staffUser.id, staff.id));
  await audit(staff, "password-change", null);
  redirect("/backoffice?password=ok");
}
