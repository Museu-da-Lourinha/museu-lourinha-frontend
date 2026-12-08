"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, museumStaff } from "@/lib/db/schema";
import type { FormState } from "./catalog-actions";
import { saveOrder } from "./order";

/** Colaboradores do GEAL – Museu da Lourinhã (página Museu → Equipa). Só a Administração. */

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const LIST = "/backoffice/site/colaboradores";

function refreshSite() {
  updateTag("search");
  revalidatePath("/pt/museu");
  revalidatePath("/en/museu");
  revalidatePath(LIST);
}

export async function saveStaff(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const name = str(f, "name");
  const rolePt = str(f, "rolePt");
  if (!name || !rolePt)
    return { error: "Nome e função (PT) são obrigatórios." };
  const initials = str(f, "initials").toUpperCase();
  if (initials.length > 3)
    return {
      error:
        "Iniciais: no máximo 3 letras (ou deixe vazio para calcular a partir do nome).",
    };
  const values = {
    active: f.get("active") === "on",
    name,
    initials: initials || null,
    rolePt,
    roleEn: str(f, "roleEn") || null,
  };

  const db = getDb();
  let target = id;
  if (id)
    await db.update(museumStaff).set(values).where(eq(museumStaff.id, id));
  else {
    const all = await db.select({ sort: museumStaff.sort }).from(museumStaff);
    target = (
      await db
        .insert(museumStaff)
        .values({
          ...values,
          sort: Math.max(0, ...all.map((x) => x.sort)) + 10,
        })
        .returning({ id: museumStaff.id })
    )[0].id;
  }
  await db
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: id ? "staff-update" : "staff-create",
      details: { id: target, name },
    });
  refreshSite();
  if (!id) redirect(`${LIST}/${target}`);
  return {
    ok: values.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deleteStaff(id: string) {
  const staff = await requireAdmin();
  const [m] = await getDb()
    .delete(museumStaff)
    .where(eq(museumStaff.id, id))
    .returning({ name: museumStaff.name });
  await getDb()
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: "staff-delete",
      details: { id, name: m?.name },
    });
  refreshSite();
  redirect(LIST);
}

/** Nova ordem (arrastar no backoffice). */
export async function reorderStaff(ids: string[]) {
  await requireAdmin();
  const all = await getDb().select({ id: museumStaff.id }).from(museumStaff);
  const r = await saveOrder(
    ids,
    all.map((x) => x.id),
    (t, id, sort) =>
      t.update(museumStaff).set({ sort }).where(eq(museumStaff.id, id)),
  );
  if (!r.error) refreshSite();
  return r;
}
