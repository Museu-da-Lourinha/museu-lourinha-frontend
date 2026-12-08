"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, schoolVisits } from "@/lib/db/schema";
import {
  SCHOOL_VISIT_STATUS,
  type SchoolVisitStatus,
} from "@/lib/school-visits";
import type { FormState } from "./catalog-actions";

/** Visitas escolares: a receção e a Administração gerem os pedidos. */

const str = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function updateSchoolVisit(
  id: string,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireStaff();
  const status = str(f, "status") as SchoolVisitStatus;
  if (!SCHOOL_VISIT_STATUS.includes(status))
    return { error: "Estado inválido." };
  const visitDate = str(f, "visitDate");
  const arrival = str(f, "arrival");
  const endTime = str(f, "endTime");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate))
    return { error: "Data inválida." };
  if (!TIME.test(arrival) || !TIME.test(endTime) || endTime <= arrival)
    return {
      error: "Horas inválidas (a hora de fim tem de ser depois da chegada).",
    };
  const students = Number(str(f, "students"));
  const companions = Number(str(f, "companions"));
  if (
    !Number.isInteger(students) ||
    students < 1 ||
    !Number.isInteger(companions) ||
    companions < 0
  )
    return { error: "Número de alunos ou acompanhantes inválido." };
  const notes = str(f, "notes") || null;

  const db = getDb();
  const [prev] = await db
    .select()
    .from(schoolVisits)
    .where(eq(schoolVisits.id, id));
  if (!prev) return { error: "Pedido não encontrado." };
  await db
    .update(schoolVisits)
    .set({ status, visitDate, arrival, endTime, students, companions, notes })
    .where(eq(schoolVisits.id, id));

  const changes: Record<string, [unknown, unknown]> = {};
  for (const [k, v] of Object.entries({
    status,
    visitDate,
    arrival,
    endTime,
    students,
    companions,
  }))
    if (prev[k as keyof typeof prev] !== v)
      changes[k] = [prev[k as keyof typeof prev], v];
  if (prev.notes !== notes) changes.notes = ["…", "…"];
  if (Object.keys(changes).length)
    await db
      .insert(auditLog)
      .values({
        userId: staff.id,
        userEmail: staff.email,
        action: "school-visit-update",
        details: { id, school: prev.schoolName, changes },
      });
  revalidatePath("/backoffice/visitas-escolares");
  revalidatePath(`/backoffice/visitas-escolares/${id}`);
  return { ok: "Guardado." };
}

/** Apagar (ex.: pedido em duplicado ou spam). Só a Administração. */
export async function deleteSchoolVisit(id: string) {
  const staff = await requireAdmin();
  const [v] = await getDb()
    .delete(schoolVisits)
    .where(eq(schoolVisits.id, id))
    .returning({
      school: schoolVisits.schoolName,
      date: schoolVisits.visitDate,
    });
  await getDb()
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: "school-visit-delete",
      details: { id, ...v },
    });
  revalidatePath("/backoffice/visitas-escolares");
  redirect("/backoffice/visitas-escolares");
}
