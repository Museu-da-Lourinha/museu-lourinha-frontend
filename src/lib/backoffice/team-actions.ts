"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, teamMembers } from "@/lib/db/schema";
import { UploadError, uploadImage } from "@/lib/media/storage";
import type { FormState } from "./catalog-actions";
import { saveOrder } from "./order";

/** Equipa de investigação (Administração). */

const str = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const orNull = (v: string) => v || null;
const POSITIONS = ["", "top", "center 25%", "center", "bottom"];

function refreshSite() {
  updateTag("search");
  revalidatePath("/pt/investigacao-cientifica");
  revalidatePath("/en/investigacao-cientifica");
  revalidatePath("/backoffice/site/equipa");
}

export async function saveTeamMember(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const namePt = str(f, "namePt");
  const rolePt = str(f, "rolePt");
  if (!namePt || !rolePt)
    return { error: "Nome e função (PT) são obrigatórios." };
  const position = str(f, "photoPosition");
  if (!POSITIONS.includes(position))
    return { error: "Enquadramento inválido." };

  let photo: string | undefined;
  const file = f.get("photo");
  if (file instanceof File && file.size > 0) {
    try {
      photo = await uploadImage(file, "equipa", { maxSize: 900, name: namePt });
    } catch (e) {
      return {
        error:
          e instanceof UploadError
            ? e.message
            : "Falha a guardar a fotografia.",
      };
    }
  }

  const values = {
    active: f.get("active") === "on",
    namePt,
    nameEn: orNull(str(f, "nameEn")),
    rolePt,
    roleEn: orNull(str(f, "roleEn")),
    affPt: orNull(str(f, "affPt")),
    affEn: orNull(str(f, "affEn")),
    bioPt: orNull(str(f, "bioPt")),
    bioEn: orNull(str(f, "bioEn")),
    photoPosition: orNull(position),
    ...(photo ? { photo } : {}),
  };
  const db = getDb();
  let target = id;
  if (id)
    await db.update(teamMembers).set(values).where(eq(teamMembers.id, id));
  else {
    const all = await db.select({ sort: teamMembers.sort }).from(teamMembers);
    const sort = Math.max(0, ...all.map((x) => x.sort)) + 10;
    target = (
      await db
        .insert(teamMembers)
        .values({ ...values, sort })
        .returning({ id: teamMembers.id })
    )[0].id;
  }
  await db
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: id ? "team-update" : "team-create",
      details: { id: target, name: namePt },
    });
  refreshSite();
  if (!id) redirect(`/backoffice/site/equipa/${target}`);
  return {
    ok: values.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deleteTeamMember(id: string) {
  const staff = await requireAdmin();
  const [m] = await getDb()
    .delete(teamMembers)
    .where(eq(teamMembers.id, id))
    .returning({ name: teamMembers.namePt });
  await getDb()
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: "team-delete",
      details: { id, name: m?.name },
    });
  refreshSite();
  redirect("/backoffice/site/equipa");
}

/** Nova ordem (arrastar no backoffice). */
export async function reorderTeam(ids: string[]) {
  await requireAdmin();
  const all = await getDb().select({ id: teamMembers.id }).from(teamMembers);
  const r = await saveOrder(
    ids,
    all.map((x) => x.id),
    (t, id, sort) =>
      t.update(teamMembers).set({ sort }).where(eq(teamMembers.id, id)),
  );
  if (!r.error) refreshSite();
  return r;
}
