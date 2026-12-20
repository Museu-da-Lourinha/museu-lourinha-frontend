import { and, count, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { schoolNotes, schoolPrebookings, schoolVisits, type SchoolVisit } from "@/lib/db/schema";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { sendMail } from "@/lib/bilheteira/email/send";
import ptMessages from "../../messages/pt.json";

/**
 * Pedidos de visita escolar (formulário da página Visitar, em modal).
 * Ficam na base de dados, para o Museu os gerir no backoffice, e o Museu
 * recebe um email com o pedido (responder ao email responde ao professor).
 */

/** Atividades, sempre em PT (o formulário manda o índice). */
export const ACTIVITIES: string[] = ptMessages.VisitarPage.school.form.activities;

export const SCHOOL_VISIT_STATUS = ["pendente", "confirmada", "recusada", "cancelada"] as const;
export type SchoolVisitStatus = (typeof SCHOOL_VISIT_STATUS)[number];
export const STATUS_LABEL: Record<SchoolVisitStatus, string> = {
  pendente: "Pendente",
  confirmada: "Confirmada",
  recusada: "Recusada",
  cancelada: "Cancelada",
};

const MAX_PER_IP_DAY = 5;
const MAX_PER_EMAIL_DAY = 3;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (max: number) => z.string().trim().min(1).max(max);

export const SchoolVisitInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  arrival: z.string().regex(TIME),
  end: z.string().regex(TIME),
  schoolName: text(200),
  address: text(300),
  year: text(80),
  students: z.coerce.number().int().min(1).max(1000),
  companions: z.coerce.number().int().min(0).max(200),
  schoolPhone: text(40),
  nif: z.string().trim().regex(/^\d{9}$/),
  activity: z.coerce.number().int().min(0),
  teacher: text(120),
  mobile: text(40),
  email: z.email().max(200),
  accept: z.literal(true),
  locale: z.enum(["pt", "en"]),
  /**
   * Armadilha para robôs: tem de vir vazio. Não se chama "website": o Chrome
   * preenchia-o com o preenchimento automático e o pedido era recusado.
   */
  sf_hp: z.string().max(0).optional(),
  /** Token da pré-reserva (link enviado pelo Museu), se o formulário veio daí. */
  pre: z.string().trim().max(64).optional(),
});
export type SchoolVisitInput = z.infer<typeof SchoolVisitInput>;

/** Códigos de erro (o formulário mostra a mensagem certa para cada um). */
export type SchoolVisitError = "invalid" | "past-date" | "end-before-arrival" | "too-many";

export async function createSchoolVisit(input: SchoolVisitInput, ip: string | null): Promise<{ id: string } | { error: SchoolVisitError; fields?: string[] }> {
  if (input.date <= lisbonToday().date) return { error: "past-date", fields: ["date"] };
  if (input.end <= input.arrival) return { error: "end-before-arrival", fields: ["end"] };
  const activity = ACTIVITIES[input.activity];
  if (!activity) return { error: "invalid", fields: ["activity"] };

  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const [recent] = await db
    .select({
      byIp: ip ? sql<number>`count(*) filter (where ${schoolVisits.clientIp} = ${ip})::int` : sql<number>`0`,
      byEmail: sql<number>`count(*) filter (where ${schoolVisits.email} = ${email})::int`,
    })
    .from(schoolVisits)
    .where(gt(schoolVisits.createdAt, sql`now() - interval '24 hours'`));
  if ((recent?.byIp ?? 0) >= MAX_PER_IP_DAY || (recent?.byEmail ?? 0) >= MAX_PER_EMAIL_DAY) return { error: "too-many" };

  const [row] = await db
    .insert(schoolVisits)
    .values({
      visitDate: input.date,
      arrival: input.arrival,
      endTime: input.end,
      schoolName: input.schoolName,
      address: input.address,
      schoolYear: input.year,
      students: input.students,
      companions: input.companions,
      schoolPhone: input.schoolPhone,
      nif: input.nif,
      activity,
      teacher: input.teacher,
      mobile: input.mobile,
      email,
      locale: input.locale,
      clientIp: ip,
    })
    .returning();

  // Veio de uma pré-reserva: fica ligada a este pedido e deixa de abrir o formulário preenchido.
  let fromPrebooking = false;
  if (input.pre) {
    const done = await db
      .update(schoolPrebookings)
      .set({ status: "preenchida", visitId: row.id, filledAt: new Date() })
      .where(and(eq(schoolPrebookings.token, input.pre), eq(schoolPrebookings.status, "enviada")))
      .returning({ id: schoolPrebookings.id });
    fromPrebooking = done.length > 0;
    // As notas internas da pré-reserva passam a aparecer também no pedido.
    if (done[0]) await db.update(schoolNotes).set({ visitId: row.id }).where(eq(schoolNotes.prebookingId, done[0].id));
  }

  try {
    await notifyMuseum(row, fromPrebooking);
  } catch (e) {
    // O pedido fica guardado e aparece no backoffice mesmo que o email falhe.
    console.error("[visitas-escolares] email ao Museu falhou", e);
  }
  return { id: row.id };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Linhas do pedido, pela ordem do formulário (email e backoffice). */
export function visitRows(v: SchoolVisit): [string, string][] {
  return [
    ["Data da visita", fmtDate(v.visitDate)],
    ["Hora de chegada à Lourinhã", v.arrival],
    ["Hora de fim (previsível)", v.endTime],
    ["Atividade", v.activity],
    ["Escola", v.schoolName],
    ["Morada", v.address],
    ["Ano de escolaridade", v.schoolYear],
    ["Nº de alunos", String(v.students)],
    ["Nº de acompanhantes", String(v.companions)],
    ["Contacto da escola", v.schoolPhone],
    ["NIF", v.nif],
    ["Professor responsável", v.teacher],
    ["Telemóvel", v.mobile],
    ["Email", v.email],
  ];
}

async function notifyMuseum(v: SchoolVisit, fromPrebooking = false) {
  const to = process.env.SCHOOL_VISITS_EMAIL || "visitasml@museulourinha.org";
  const base = process.env.SITE_URL || process.env.BETTER_AUTH_URL || "";
  const link = `${base}/backoffice/visitas-escolares/${v.id}`;
  const rows = visitRows(v);
  const html = `<div style="font-family:Arial,sans-serif;color:#161a24">
<h2 style="color:#25408F;margin:0 0 6px">Novo pedido de visita escolar</h2>
<p style="margin:0 0 16px">${esc(v.schoolName)} · ${esc(fmtDate(v.visitDate))}${fromPrebooking ? " · a partir de uma pré-reserva" : ""}</p>
<table cellpadding="6" style="border-collapse:collapse;font-size:14px">${rows
    .map(([k, val]) => `<tr><td style="color:#5d6475;border-bottom:1px solid #eee">${esc(k)}</td><td style="border-bottom:1px solid #eee"><b>${esc(val)}</b></td></tr>`)
    .join("")}</table>
<p style="margin:20px 0 0">O professor aceitou a declaração de responsabilidade.</p>
<p><a href="${esc(link)}">Abrir no backoffice</a> · responder a este email responde ao professor.</p></div>`;
  const textBody = `Novo pedido de visita escolar\n\n${rows.map(([k, val]) => `${k}: ${val}`).join("\n")}\n\nBackoffice: ${link}`;
  await sendMail({ to, subject: `Pedido de visita escolar: ${v.schoolName} (${v.visitDate})`, html, text: textBody, replyTo: v.email });
}

/** Contagem de pedidos pendentes (para o menu e o painel do backoffice). */
export async function pendingSchoolVisits(): Promise<number> {
  const [r] = await getDb().select({ n: count() }).from(schoolVisits).where(eq(schoolVisits.status, "pendente"));
  return r?.n ?? 0;
}

