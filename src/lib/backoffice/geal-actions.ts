"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, gealBodies, gealDocuments } from "@/lib/db/schema";
import type { FormState } from "./catalog-actions";
import { saveOrder } from "./order";

/** GEAL: Órgãos Sociais e documentos da Assembleia Geral (Administração). */

const str = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const orNull = (v: string) => v || null;
const LIST = "/backoffice/site/geal";

function refreshSite() {
  revalidatePath("/pt/geal");
  revalidatePath("/en/geal");
  revalidatePath(LIST);
}

async function log(action: string, details: Record<string, unknown>) {
  const staff = await requireAdmin();
  await getDb()
    .insert(auditLog)
    .values({ userId: staff.id, userEmail: staff.email, action, details });
}

/* ---------------- Órgãos Sociais ---------------- */

const Members = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(120),
      initials: z.string().trim().max(3).nullish(),
      rolePt: z.string().trim().min(1).max(120),
      roleEn: z.string().trim().max(120).nullish(),
    }),
  )
  .max(60);

export async function saveBody(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const titlePt = str(f, "titlePt");
  if (!titlePt) return { error: "O nome do órgão (PT) é obrigatório." };
  let members: z.infer<typeof Members>;
  try {
    members = Members.parse(JSON.parse(str(f, "members") || "[]"));
  } catch {
    return { error: "Membros: cada linha precisa de nome e cargo (PT)." };
  }
  const values = {
    active: f.get("active") === "on",
    titlePt,
    titleEn: orNull(str(f, "titleEn")),
    notePt: orNull(str(f, "notePt")),
    noteEn: orNull(str(f, "noteEn")),
    members: members.map((m) => ({
      name: m.name,
      initials: m.initials?.toUpperCase() || null,
      rolePt: m.rolePt,
      roleEn: m.roleEn || null,
    })),
  };
  const db = getDb();
  let target = id;
  if (id) await db.update(gealBodies).set(values).where(eq(gealBodies.id, id));
  else {
    const all = await db.select({ sort: gealBodies.sort }).from(gealBodies);
    target = (
      await db
        .insert(gealBodies)
        .values({
          ...values,
          sort: Math.max(0, ...all.map((x) => x.sort)) + 10,
        })
        .returning({ id: gealBodies.id })
    )[0].id;
  }
  await log(id ? "geal-body-update" : "geal-body-create", {
    id: target,
    title: titlePt,
    members: members.length,
  });
  refreshSite();
  if (!id) redirect(`${LIST}/orgaos/${target}`);
  return {
    ok: values.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deleteBody(id: string) {
  await requireAdmin();
  const [b] = await getDb()
    .delete(gealBodies)
    .where(eq(gealBodies.id, id))
    .returning({ title: gealBodies.titlePt });
  await log("geal-body-delete", { id, title: b?.title });
  refreshSite();
  redirect(LIST);
}

export async function reorderBodies(ids: string[]) {
  await requireAdmin();
  const all = await getDb().select({ id: gealBodies.id }).from(gealBodies);
  const r = await saveOrder(
    ids,
    all.map((x) => x.id),
    (t, id, sort) =>
      t.update(gealBodies).set({ sort }).where(eq(gealBodies.id, id)),
  );
  if (!r.error) refreshSite();
  return r;
}

/* ---------------- Documentos da Assembleia Geral ---------------- */

const FILE_URL =
  /^(\/ficheiros\/\S+\.pdf|\/api\/media\/geal\/\S+\.pdf|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/\S+)$/i;

export async function saveDocument(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const year = Number(str(f, "year"));
  if (!Number.isInteger(year) || year < 1980 || year > 2100)
    return { error: "Ano inválido." };
  const groupPt = str(f, "groupPt");
  const labelPt = str(f, "labelPt");
  if (!groupPt || !labelPt)
    return { error: "O grupo e o nome do documento (PT) são obrigatórios." };
  const file = str(f, "file");
  if (!file) return { error: "Carregue o PDF do documento." };
  if (!FILE_URL.test(file))
    return { error: "Ficheiro inválido: carregue o PDF outra vez." };

  const values = {
    active: f.get("active") === "on",
    year,
    groupPt,
    groupEn: orNull(str(f, "groupEn")),
    labelPt,
    labelEn: orNull(str(f, "labelEn")),
    file,
  };
  const db = getDb();
  const [prev] = id
    ? await db
        .select({ year: gealDocuments.year, groupPt: gealDocuments.groupPt })
        .from(gealDocuments)
        .where(eq(gealDocuments.id, id))
    : [];
  if (id && !prev) return { error: "Documento não encontrado." };
  let sort: number | undefined;
  // Novo, ou mudou de ano/grupo: fica no fim desse grupo.
  if (!id || prev.year !== year || prev.groupPt !== groupPt) {
    const group = await db
      .select({ sort: gealDocuments.sort })
      .from(gealDocuments)
      .where(
        and(eq(gealDocuments.year, year), eq(gealDocuments.groupPt, groupPt)),
      );
    const inYear = await db
      .select({ sort: gealDocuments.sort })
      .from(gealDocuments)
      .where(eq(gealDocuments.year, year));
    sort =
      Math.max(0, ...(group.length ? group : inYear).map((x) => x.sort)) + 10;
  }
  let target = id;
  if (id)
    await db
      .update(gealDocuments)
      .set({ ...values, ...(sort !== undefined ? { sort } : {}) })
      .where(eq(gealDocuments.id, id));
  else
    target = (
      await db
        .insert(gealDocuments)
        .values({ ...values, sort: sort ?? 0 })
        .returning({ id: gealDocuments.id })
    )[0].id;
  await log(id ? "geal-doc-update" : "geal-doc-create", {
    id: target,
    year,
    group: groupPt,
    label: labelPt,
  });
  refreshSite();
  if (!id) redirect(`${LIST}/documentos/${target}?ok=1`);
  return {
    ok: values.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deleteDocument(id: string) {
  await requireAdmin();
  const [d] = await getDb()
    .delete(gealDocuments)
    .where(eq(gealDocuments.id, id))
    .returning({ year: gealDocuments.year, label: gealDocuments.labelPt });
  await log("geal-doc-delete", { id, ...d });
  refreshSite();
  redirect(`${LIST}#assembleia-geral`);
}

/** Nova ordem dos documentos de um grupo, num ano. */
export async function reorderDocuments(
  year: number,
  groupPt: string,
  ids: string[],
) {
  await requireAdmin();
  const db = getDb();
  const group = await db
    .select({ id: gealDocuments.id, sort: gealDocuments.sort })
    .from(gealDocuments)
    .where(
      and(eq(gealDocuments.year, year), eq(gealDocuments.groupPt, groupPt)),
    );
  // Mantém o lugar do grupo no ano: as posições novas reutilizam as do grupo.
  const slots = group.map((g) => g.sort).sort((a, b) => a - b);
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, id, k) =>
      t
        .update(gealDocuments)
        .set({ sort: slots[k / 10] })
        .where(eq(gealDocuments.id, id)),
  );
  if (!r.error) refreshSite();
  return r;
}
