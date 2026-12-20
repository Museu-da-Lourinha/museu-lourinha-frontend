"use server";

import { and, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { invoiceQuotaPayment } from "@/lib/socios/invoice.server";
import { getDb } from "@/lib/db";
import { auditLog, memberQuotas, members, type Member } from "@/lib/db/schema";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { mailConfigured } from "@/lib/bilheteira/email/send";
import { sendLoginEmail, sendReminderEmails } from "@/lib/socios/emails";
import { createLoginLink } from "@/lib/socios/session";
import { formatPrice } from "@/lib/bilheteira/catalog";
import { parseImport, importQuotaAmount } from "@/lib/socios/import";
import { unpaidMembers } from "@/lib/socios/queries";
import { QUOTA_METHOD_LABEL, TIER_PRICE, currentYear, isTier } from "@/lib/socios/tiers";
import type { FormState } from "./catalog-actions";

/** Sócios e quotas no backoffice. A receção gere; importar e apagar só a Administração. */

const str = (f: FormData, k: string) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim();
const opt = (f: FormData, k: string) => str(f, k) || null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const done = (id?: string) => {
  revalidatePath("/backoffice/socios");
  revalidatePath("/backoffice/socios/quotas");
  if (id) revalidatePath(`/backoffice/socios/${id}`);
};

async function audit(staff: { id: string; email: string }, action: string, details: Record<string, unknown>) {
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action, details });
}

/** Criar (id null) ou guardar um sócio. */
export async function saveMember(id: string | null, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("socios.lista");
  const name = str(f, "name");
  const email = str(f, "email").toLowerCase() || null;
  const tier = str(f, "tier");
  const status = str(f, "status");
  const numberRaw = str(f, "number");
  if (name.length < 2) return { error: "Escreva o nome." };
  if (email && !EMAIL.test(email)) return { error: "Email inválido." };
  if (!isTier(tier)) return { error: "Escolha a modalidade." };
  if (!["pendente", "ativo", "inativo"].includes(status)) return { error: "Estado inválido." };
  if (numberRaw && !/^\d{1,7}$/.test(numberRaw)) return { error: "N.º de sócio inválido." };
  for (const k of ["birthDate", "joinedOn"]) if (str(f, k) && !DATE.test(str(f, k))) return { error: "Data inválida." };
  const nif = str(f, "nif").replace(/\s/g, "");
  if (nif && !/^\d{9}$/.test(nif)) return { error: "O NIF tem 9 algarismos." };
  const family = str(f, "family")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((name) => ({ name: name.slice(0, 200) }));

  const db = getDb();
  if (email) {
    const [dup] = await db
      .select({ id: members.id, name: members.name })
      .from(members)
      .where(and(sql`lower(${members.email}) = ${email}`, id ? ne(members.id, id) : undefined));
    if (dup) return { error: `Já existe um sócio com este email (${dup.name}).` };
  }
  let number = numberRaw ? Number(numberRaw) : null;
  if (number) {
    const [dup] = await db
      .select({ name: members.name })
      .from(members)
      .where(and(eq(members.number, number), id ? ne(members.id, id) : undefined));
    if (dup) return { error: `O n.º ${number} já é de ${dup.name}.` };
  }
  // Sócio ativo sem número: o seguinte livre.
  if (!number && status === "ativo") {
    const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${members.number}), 0) + 1` }).from(members);
    number = next;
  }

  const data = {
    name,
    email,
    tier,
    status: status as Member["status"],
    number,
    phone: opt(f, "phone"),
    nif: nif || null,
    address: opt(f, "address"),
    postalCode: opt(f, "postalCode"),
    city: opt(f, "city"),
    birthDate: opt(f, "birthDate"),
    joinedOn: opt(f, "joinedOn") ?? (status === "ativo" ? lisbonToday().date : null),
    family: family.length ? family : null,
    notes: opt(f, "notes"),
    locale: str(f, "locale") === "en" ? "en" : "pt",
  };
  if (id) {
    const [prev] = await db.select().from(members).where(eq(members.id, id));
    if (!prev) return { error: "Sócio não encontrado." };
    await db.update(members).set(data).where(eq(members.id, id));
    await audit(staff, "member-update", { id, name, ...(prev.status !== data.status ? { status: [prev.status, data.status] } : {}) });
    done(id);
    return { ok: "Guardado." };
  }
  const [m] = await db.insert(members).values({ ...data, source: "backoffice" }).returning({ id: members.id });
  await audit(staff, "member-create", { id: m.id, name });
  done();
  redirect(`/backoffice/socios/${m.id}?novo=1`);
}

export async function deleteMember(id: string) {
  const staff = await requirePerm("extra.apagar");
  const [m] = await getDb().delete(members).where(eq(members.id, id)).returning({ name: members.name, number: members.number });
  if (m) await audit(staff, "member-delete", { id, ...m });
  done();
  redirect("/backoffice/socios");
}

/** Registar uma quota paga fora do site (receção, transferência, MB WAY…). */
export async function addQuota(memberId: string, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("socios.lista", "socios.quotas");
  const year = Number(str(f, "year"));
  const amount = Number(str(f, "amount").replace(",", "."));
  const method = str(f, "method");
  const paidOn = str(f, "paidOn");
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return { error: "Ano inválido." };
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) return { error: "Valor inválido." };
  if (!QUOTA_METHOD_LABEL[method] || method === "online") return { error: "Escolha a forma de pagamento." };
  if (!DATE.test(paidOn)) return { error: "Data de pagamento inválida." };

  const db = getDb();
  const [m] = await db.select().from(members).where(eq(members.id, memberId));
  if (!m) return { error: "Sócio não encontrado." };
  const [existing] = await db.select().from(memberQuotas).where(and(eq(memberQuotas.memberId, memberId), eq(memberQuotas.year, year)));
  if (existing?.status === "paga") return { error: `A quota de ${year} já está registada como paga.` };
  const values = { memberId, year, amountCents: Math.round(amount * 100), method, paidOn, recordedBy: staff.email, note: opt(f, "note"), status: "paga" as const };
  if (existing) await db.update(memberQuotas).set(values).where(eq(memberQuotas.id, existing.id));
  else await db.insert(memberQuotas).values(values);

  // Inscrição pendente que paga na receção: fica ativa.
  if (m.status === "pendente") {
    const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${members.number}), 0) + 1` }).from(members);
    await db.update(members).set({ status: "ativo", number: m.number ?? next, joinedOn: m.joinedOn ?? paidOn }).where(eq(members.id, memberId));
  }
  await audit(staff, "member-quota-add", { id: memberId, name: m.name, year, amountCents: values.amountCents, method });
  done(memberId);
  return { ok: `Quota de ${year} registada.` };
}

/** Anular uma quota registada por engano. */
export async function voidQuota(memberId: string, quotaId: string) {
  const staff = await requirePerm("socios.lista", "socios.quotas");
  const [q] = await getDb()
    .update(memberQuotas)
    .set({ status: "anulada" })
    .where(and(eq(memberQuotas.id, quotaId), eq(memberQuotas.memberId, memberId)))
    .returning({ year: memberQuotas.year });
  if (q) await audit(staff, "member-quota-void", { id: memberId, year: q.year });
  done(memberId);
}

/** Enviar ao sócio o link de acesso à área de sócio. */
export async function sendMemberAccess(memberId: string): Promise<FormState> {
  const staff = await requirePerm("socios.lista");
  const [m] = await getDb().select().from(members).where(eq(members.id, memberId));
  if (!m?.email) return { error: "Este sócio não tem email." };
  if (!mailConfigured() && process.env.VERCEL_ENV === "production") return { error: "O envio de emails do site ainda não está configurado." };
  try {
    await sendLoginEmail(m);
  } catch (e) {
    console.error("[socios] link de acesso", e);
    return { error: "O email falhou. Tente de novo." };
  }
  await audit(staff, "member-access-link", { id: memberId, email: m.email });
  return { ok: `Link de acesso enviado para ${m.email}.` };
}

/** Lembrete aos sócios ativos com a quota de `year` por pagar (só os que têm email e valor fixo). */
export async function sendQuotaReminders(year: number, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("socios.quotas");
  const subject = str(f, "subject");
  const body = str(f, "body");
  if (!subject || subject.length > 200) return { error: "Escreva o assunto." };
  if (body.length < 10 || body.length > 5000) return { error: "Escreva a mensagem." };
  if (!mailConfigured() && process.env.VERCEL_ENV === "production") return { error: "O envio de emails do site ainda não está configurado." };

  const list = (await unpaidMembers(year)).filter((m) => m.email && TIER_PRICE[m.tier]);
  if (!list.length) return { error: "Não há sócios com email e quota por pagar." };
  let sent = 0;
  try {
    sent = await sendReminderEmails(
      list.map((m) => ({ member: m, amountCents: TIER_PRICE[m.tier]! })),
      year,
      subject,
      body,
    );
  } catch (e) {
    console.error("[socios] lembretes", e);
    return { error: `O envio falhou: ${(e as Error).message}` };
  }
  await getDb()
    .update(members)
    .set({ lastReminderAt: new Date() })
    .where(inArray(members.id, list.map((m) => m.id)));
  await audit(staff, "member-quota-reminders", { year, sent, subject });
  done();
  return { ok: `Lembrete enviado a ${sent} sócio${sent === 1 ? "" : "s"}.` };
}

/** Número em formato internacional para o WhatsApp (só algarismos; PT por omissão). */
function waNumber(phone: string | null): string | null {
  if (!phone) return null;
  let d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^9\d{8}$/.test(d)) d = `351${d}`;
  return /^\d{10,15}$/.test(d) ? d : null;
}

/**
 * Mensagem de WhatsApp com o link pessoal para pagar a quota (para sócios sem email).
 * Devolve o endereço wa.me com o texto já escrito; quem está no backoffice carrega em enviar.
 */
export async function whatsappQuotaLink(memberId: string): Promise<{ url?: string; error?: string }> {
  const staff = await requirePerm("socios.quotas", "socios.lista");
  const [m] = await getDb().select().from(members).where(eq(members.id, memberId));
  if (!m) return { error: "Sócio não encontrado." };
  const to = waNumber(m.phone);
  if (!to) return { error: "Telefone inválido para WhatsApp." };
  const price = TIER_PRICE[m.tier];
  if (!price) return { error: "Modalidade sem valor fixo." };
  const year = currentYear();
  const link = await createLoginLink(m, 30 * 24 * 60, "pagar");
  const first = m.name.split(" ")[0];
  const text =
    m.locale === "en"
      ? `Hello ${first}, your ${year} Guardian membership fee for the Museu da Lourinhã (${formatPrice(price, "en")}) is still unpaid. You can pay it here by MB WAY, Multibanco or card: ${link}\n\nThank you for being part of this mission.\nMuseu da Lourinhã`
      : `Olá ${first}, a sua quota de Guardião do Museu da Lourinhã de ${year} (${formatPrice(price, "pt")}) ainda não está paga. Pode pagá-la aqui, por MB WAY, Multibanco ou cartão: ${link}\n\nObrigado por fazer parte desta missão.\nMuseu da Lourinhã`;
  await getDb().update(members).set({ lastReminderAt: new Date() }).where(eq(members.id, memberId));
  await audit(staff, "member-whatsapp-reminder", { id: memberId, name: m.name, year });
  done(memberId);
  return { url: `https://wa.me/${to}?text=${encodeURIComponent(text)}` };
}

/* ---------- Importação ---------- */

export type ImportPreview = {
  error?: string;
  unknownColumns?: string[];
  rows?: { line: number; number: number | null; name: string; email: string | null; tier: string; status: string; years: number[]; errors: string[] }[];
  ok?: string;
};

async function checkAgainstDb(rows: ReturnType<typeof parseImport>["rows"]) {
  const db = getDb();
  const numbers = rows.map((r) => r.number).filter((n): n is number => n != null);
  const emails = rows.map((r) => r.email).filter((e): e is string => Boolean(e));
  const existing = numbers.length || emails.length
    ? await db
        .select({ number: members.number, email: members.email })
        .from(members)
        .where(
          or(
            numbers.length ? inArray(members.number, numbers) : undefined,
            emails.length ? and(isNotNull(members.email), inArray(sql`lower(${members.email})`, emails)) : undefined,
          ),
        )
    : [];
  for (const r of rows) {
    if (r.number != null && existing.some((e) => e.number === r.number)) r.errors.push(`já existe o sócio n.º ${r.number}`);
    if (r.email && existing.some((e) => e.email?.toLowerCase() === r.email)) r.errors.push("já existe um sócio com este email");
  }
}

/** Passo 1: lê o ficheiro e mostra o que vai ser importado (sem gravar). */
export async function previewImport(_: ImportPreview, f: FormData): Promise<ImportPreview> {
  await requirePerm("socios.importar");
  const text = String(f.get("csv") ?? "");
  if (!text.trim()) return { error: "Escolha um ficheiro CSV." };
  if (text.length > 2_000_000) return { error: "Ficheiro demasiado grande." };
  const p = parseImport(text);
  if (p.error) return { error: p.error, unknownColumns: p.unknownColumns };
  await checkAgainstDb(p.rows);
  if (f.get("go") === "1") {
    const staff = await requirePerm("socios.importar");
    const good = p.rows.filter((r) => !r.errors.length);
    if (!good.length) return { error: "Nenhuma linha sem erros para importar." };
    const db = getDb();
    await db.transaction(async (t) => {
      let [{ next }] = await t.select({ next: sql<number>`coalesce(max(${members.number}), 0) + 1` }).from(members);
      const maxInFile = Math.max(0, ...good.map((r) => r.number ?? 0));
      next = Math.max(next, maxInFile + 1);
      for (const r of good) {
        const [m] = await t
          .insert(members)
          .values({
            number: r.number ?? (r.status === "ativo" ? next++ : null),
            status: r.status,
            tier: r.tier,
            name: r.name,
            email: r.email,
            phone: r.phone,
            nif: r.nif,
            address: r.address,
            postalCode: r.postalCode,
            city: r.city,
            birthDate: r.birthDate,
            joinedOn: r.joinedOn,
            notes: r.notes,
            source: "importacao",
          })
          .returning({ id: members.id });
        if (r.years.length)
          await t.insert(memberQuotas).values(
            r.years.map((year) => ({ memberId: m.id, year, amountCents: importQuotaAmount(r.tier), method: "importacao", paidOn: `${year}-01-01`, recordedBy: staff.email, note: "Importado da lista de sócios" })),
          );
      }
    });
    await audit(staff, "member-import", { imported: good.length, skipped: p.rows.length - good.length });
    done();
    return { ok: `Importados ${good.length} sócio${good.length === 1 ? "" : "s"}${p.rows.length - good.length ? `; ${p.rows.length - good.length} linha(s) com erros ficaram de fora` : ""}.` };
  }
  return {
    unknownColumns: p.unknownColumns,
    rows: p.rows.map((r) => ({ line: r.line, number: r.number, name: r.name, email: r.email, tier: r.tier, status: r.status, years: r.years, errors: r.errors })),
  };
}

/** Emite já a fatura de um pagamento online de quota no Vendus (quando a automática falhou). */
export async function issueQuotaInvoice(memberId: string, paymentId: string) {
  const staff = await requirePerm("socios.lista", "socios.quotas");
  const result = await invoiceQuotaPayment(paymentId);
  await audit(staff, "quota-invoice-vendus", { memberId, paymentId, result });
  revalidatePath(`/backoffice/socios/${memberId}`);
}
