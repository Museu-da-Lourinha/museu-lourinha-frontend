"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, schoolNotes, schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { ACTIVITIES, SCHOOL_VISIT_STATUS, type SchoolVisitStatus } from "@/lib/school-visits";
import { newPrebookingToken, prebookingLink, sendPrebookingEmail } from "@/lib/school-prebookings";
import { mailConfigured } from "@/lib/bilheteira/email/send";
import { sendConfirmationEmail } from "@/lib/school-visit-confirmation";
import { lisbonToday } from "@/lib/bilheteira/availability";
import type { FormState } from "./catalog-actions";

/** Visitas escolares: a receção e a Administração gerem os pedidos. */

const str = (f: FormData, k: string) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim();
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function updateSchoolVisit(id: string, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("visitas");
  const status = str(f, "status") as SchoolVisitStatus;
  if (!SCHOOL_VISIT_STATUS.includes(status)) return { error: "Estado inválido." };
  const visitDate = str(f, "visitDate");
  const arrival = str(f, "arrival");
  const endTime = str(f, "endTime");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) return { error: "Data inválida." };
  if (!TIME.test(arrival) || !TIME.test(endTime) || endTime <= arrival) return { error: "Horas inválidas (a hora de fim tem de ser depois da chegada)." };
  const students = Number(str(f, "students"));
  const companions = Number(str(f, "companions"));
  if (!Number.isInteger(students) || students < 1 || !Number.isInteger(companions) || companions < 0) return { error: "Número de alunos ou acompanhantes inválido." };

  const db = getDb();
  const [prev] = await db.select().from(schoolVisits).where(eq(schoolVisits.id, id));
  if (!prev) return { error: "Pedido não encontrado." };
  await db.update(schoolVisits).set({ status, visitDate, arrival, endTime, students, companions }).where(eq(schoolVisits.id, id));

  const changes: Record<string, [unknown, unknown]> = {};
  for (const [k, v] of Object.entries({ status, visitDate, arrival, endTime, students, companions }))
    if (prev[k as keyof typeof prev] !== v) changes[k] = [prev[k as keyof typeof prev], v];
  if (Object.keys(changes).length)
    await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "school-visit-update", details: { id, school: prev.schoolName, changes } });
  revalidatePath("/backoffice/visitas-escolares");
  revalidatePath(`/backoffice/visitas-escolares/${id}`);
  return { ok: "Guardado." };
}

/**
 * Pagamento da visita recebido (registado à mão até haver pagamento pela ifthenpay):
 * o pedido fica pago (e confirmado, se ainda estava pendente) e a pré-reserva
 * ligada passa a "confirmada" (reserva confirmada). Não envia emails.
 */
export async function setSchoolVisitPaid(id: string, paid: boolean) {
  const staff = await requirePerm("visitas");
  const db = getDb();
  const [v] = await db.select().from(schoolVisits).where(eq(schoolVisits.id, id));
  if (!v) return;
  if (paid) {
    await db
      .update(schoolVisits)
      .set({ paidAt: new Date(), paidBy: staff.name, ...(v.status === "pendente" ? { status: "confirmada" as const } : {}) })
      .where(eq(schoolVisits.id, id));
    await db.update(schoolPrebookings).set({ status: "confirmada" }).where(and(eq(schoolPrebookings.visitId, id), eq(schoolPrebookings.status, "preenchida")));
  } else {
    await db.update(schoolVisits).set({ paidAt: null, paidBy: null }).where(eq(schoolVisits.id, id));
    await db.update(schoolPrebookings).set({ status: "preenchida" }).where(and(eq(schoolPrebookings.visitId, id), eq(schoolPrebookings.status, "confirmada")));
  }
  await db.insert(auditLog).values({
    userId: staff.id,
    userEmail: staff.email,
    action: paid ? "school-visit-paid" : "school-visit-unpaid",
    details: { id, school: v.schoolName },
  });
  revalidatePath("/backoffice/visitas-escolares");
  revalidatePath(`/backoffice/visitas-escolares/${id}`);
}

/**
 * Envia ao professor o email de confirmação (texto revisto na janela do backoffice)
 * e, se o pedido ainda estava pendente, marca a visita como confirmada.
 */
export async function sendSchoolVisitConfirmation(id: string, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("visitas");
  const subject = str(f, "subject");
  const body = str(f, "body");
  if (!subject || subject.length > 200) return { error: "Escreva o assunto do email." };
  if (body.length < 10 || body.length > 5000) return { error: "Escreva a mensagem." };

  const db = getDb();
  const [v] = await db.select().from(schoolVisits).where(eq(schoolVisits.id, id));
  if (!v) return { error: "Pedido não encontrado." };
  if (v.status === "recusada" || v.status === "cancelada") return { error: "Este pedido está recusado ou cancelado." };
  if (!mailConfigured() && process.env.VERCEL_ENV === "production") return { error: "O envio de emails do site ainda não está configurado." };

  try {
    await sendConfirmationEmail(v.email, subject, body, v.locale);
  } catch (e) {
    console.error("[visitas] email de confirmação falhou", e);
    return { error: `O email para ${v.email} falhou. Tente de novo daqui a pouco.` };
  }
  if (v.status === "pendente") await db.update(schoolVisits).set({ status: "confirmada" }).where(eq(schoolVisits.id, id));
  await db.insert(auditLog).values({
    userId: staff.id,
    userEmail: staff.email,
    action: "school-visit-confirmation-sent",
    details: { id, school: v.schoolName, to: v.email, by: staff.name, ...(v.status === "pendente" ? { changes: { status: ["pendente", "confirmada"] } } : {}) },
  });
  revalidatePath("/backoffice/visitas-escolares");
  revalidatePath(`/backoffice/visitas-escolares/${id}`);
  return { ok: v.status === "pendente" ? `Visita confirmada e email enviado para ${v.email}.` : `Email de confirmação enviado para ${v.email}.` };
}

/** Apagar (ex.: pedido em duplicado ou spam). Só a Administração. */
export async function deleteSchoolVisit(id: string) {
  const staff = await requirePerm("extra.apagar");
  const [v] = await getDb().delete(schoolVisits).where(eq(schoolVisits.id, id)).returning({ school: schoolVisits.schoolName, date: schoolVisits.visitDate });
  await getDb().insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "school-visit-delete", details: { id, ...v } });
  revalidatePath("/backoffice/visitas-escolares");
  redirect("/backoffice/visitas-escolares");
}

/* ---------- Pré-reservas ---------- */

const NOTE_MAX = 2000;

/**
 * Nova pré-reserva, de dois tipos ("kind"):
 * - escola: guarda os dados e envia à escola o email com o link para o formulário já preenchido;
 * - grupo (não escolar, ex.: amigos): só email, telefone e nº de pessoas; não envia email.
 * Pode levar logo uma primeira nota interna.
 */
export async function createSchoolPrebooking(_: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("visitas");
  const kind = str(f, "kind") === "grupo" ? "grupo" : "escola";
  const email = str(f, "email").toLowerCase();
  const phone = str(f, "phone");
  const students = Number(str(f, "students"));
  const visitDate = str(f, "visitDate");
  const locale = str(f, "locale") === "en" ? "en" : "pt";
  const note = str(f, "note");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "Email inválido." };
  if (phone.length < 6 || phone.length > 40) return { error: "Telefone inválido." };
  if (!Number.isInteger(students) || students < 1 || students > 1000)
    return { error: kind === "grupo" ? "Número de pessoas inválido." : "Número de alunos inválido." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) return { error: "Escolha a data da visita." };
  if (visitDate <= lisbonToday().date) return { error: "A data da visita tem de ser a partir de amanhã." };
  if (note.length > NOTE_MAX) return { error: `A nota tem de ter no máximo ${NOTE_MAX} caracteres.` };
  let activity: string | null = null;
  let schoolName: string | null = null;
  if (kind === "escola") {
    schoolName = str(f, "schoolName");
    if (schoolName.length < 2 || schoolName.length > 200) return { error: "Escreva o nome da escola." };
    activity = str(f, "activity") === "" ? null : (ACTIVITIES[Number(str(f, "activity"))] ?? null);
    if (!activity) return { error: "Escolha a atividade." };
  }

  const db = getDb();
  const [pb] = await db
    .insert(schoolPrebookings)
    .values({
      token: newPrebookingToken(),
      kind,
      status: kind === "grupo" ? "marcada" : "enviada",
      schoolName,
      email,
      phone,
      students,
      visitDate,
      activity,
      locale,
      createdBy: staff.email,
    })
    .returning();
  if (note) await db.insert(schoolNotes).values({ prebookingId: pb.id, body: note, authorId: staff.id, authorName: staff.name });
  await db.insert(auditLog).values({
    userId: staff.id,
    userEmail: staff.email,
    action: "school-prebooking-create",
    details: { id: pb.id, kind, schoolName, email, visitDate, activity },
  });
  revalidatePath("/backoffice/visitas-escolares");

  if (kind === "grupo") return { ok: `Pré-reserva de grupo guardada (${students} ${students === 1 ? "pessoa" : "pessoas"}).` };

  if (!mailConfigured() && process.env.VERCEL_ENV === "production")
    return { error: `Pré-reserva guardada, mas o envio de emails ainda não está configurado no site. Envie este link à escola: ${prebookingLink(pb)}` };

  try {
    await sendPrebookingEmail(pb);
    await db.update(schoolPrebookings).set({ sentAt: new Date() }).where(eq(schoolPrebookings.id, pb.id));
  } catch (e) {
    console.error("[pre-reserva] email falhou", e);
    return { error: `Pré-reserva guardada, mas o email para ${email} falhou. Tente "Reenviar" na lista ou envie o link à mão.` };
  }
  return { ok: `Pré-reserva criada e email enviado para ${email}.` };
}

/**
 * Acrescenta uma nota interna (com quem e quando) a uma pré-reserva ou a um pedido de
 * visita. As duas ficam ligadas: a nota aparece na pré-reserva e no pedido que veio dela.
 */
export async function addSchoolNote(target: { prebookingId?: string; visitId?: string }, _: FormState, f: FormData): Promise<FormState> {
  const staff = await requirePerm("visitas");
  const body = str(f, "note");
  if (!body) return { error: "Escreva a nota." };
  if (body.length > NOTE_MAX) return { error: `A nota tem de ter no máximo ${NOTE_MAX} caracteres.` };
  const db = getDb();
  let prebookingId: string | null = null;
  let visitId: string | null = null;
  if (target.prebookingId) {
    const [pb] = await db.select({ id: schoolPrebookings.id, visitId: schoolPrebookings.visitId }).from(schoolPrebookings).where(eq(schoolPrebookings.id, target.prebookingId));
    if (!pb) return { error: "Pré-reserva não encontrada." };
    prebookingId = pb.id;
    visitId = pb.visitId;
  } else if (target.visitId) {
    const [v] = await db.select({ id: schoolVisits.id }).from(schoolVisits).where(eq(schoolVisits.id, target.visitId));
    if (!v) return { error: "Pedido não encontrado." };
    visitId = v.id;
    const [pb] = await db.select({ id: schoolPrebookings.id }).from(schoolPrebookings).where(eq(schoolPrebookings.visitId, v.id)).limit(1);
    prebookingId = pb?.id ?? null;
  } else return { error: "Nota sem destino." };
  await db.insert(schoolNotes).values({ prebookingId, visitId, body, authorId: staff.id, authorName: staff.name });
  if (prebookingId) revalidatePath(`/backoffice/visitas-escolares/pre-reservas/${prebookingId}`);
  if (visitId) revalidatePath(`/backoffice/visitas-escolares/${visitId}`);
  revalidatePath("/backoffice/visitas-escolares");
  return { ok: "Nota acrescentada." };
}

export async function resendSchoolPrebooking(id: string) {
  const staff = await requirePerm("visitas");
  const db = getDb();
  const [pb] = await db.select().from(schoolPrebookings).where(eq(schoolPrebookings.id, id));
  if (!pb || pb.status !== "enviada" || pb.kind !== "escola") return;
  if (!mailConfigured() && process.env.VERCEL_ENV === "production") return;
  await sendPrebookingEmail(pb);
  await db.update(schoolPrebookings).set({ sentAt: new Date() }).where(eq(schoolPrebookings.id, id));
  await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "school-prebooking-resend", details: { id, email: pb.email } });
  revalidatePath("/backoffice/visitas-escolares");
}

export async function cancelSchoolPrebooking(id: string) {
  const staff = await requirePerm("visitas");
  const db = getDb();
  const [pb] = await db
    .update(schoolPrebookings)
    .set({ status: "cancelada" })
    .where(and(eq(schoolPrebookings.id, id), inArray(schoolPrebookings.status, ["enviada", "marcada"])))
    .returning({ email: schoolPrebookings.email });
  if (pb) await db.insert(auditLog).values({ userId: staff.id, userEmail: staff.email, action: "school-prebooking-cancel", details: { id, email: pb.email } });
  revalidatePath("/backoffice/visitas-escolares");
}
