"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, publications, researchProjects } from "@/lib/db/schema";
import { UploadError, uploadImage } from "@/lib/media/storage";
import type { FormState } from "./catalog-actions";
import { saveOrder } from "./order";

/** Projetos de investigação e produção científica (Administração). */

const str = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const orNull = (v: string) => v || null;

function refreshSite(...paths: string[]) {
  updateTag("search");
  revalidatePath("/pt/investigacao-cientifica");
  revalidatePath("/en/investigacao-cientifica");
  for (const p of paths) revalidatePath(p);
}

async function log(action: string, details: Record<string, unknown>) {
  const staff = await requireAdmin();
  await getDb()
    .insert(auditLog)
    .values({ userId: staff.id, userEmail: staff.email, action, details });
}

/* ---------------- Projetos ---------------- */

const PROJECT_FIELDS = [
  "title",
  "funding",
  "desc",
  "researchers",
  "institutions",
  "period",
  "amount",
  "footnote",
] as const;

export async function saveProject(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const titlePt = str(f, "titlePt");
  if (!titlePt) return { error: "O título (PT) é obrigatório." };
  const status = str(f, "status");
  if (status !== "ongoing" && status !== "past")
    return { error: "Estado inválido." };

  const values: Record<string, unknown> = {
    active: f.get("active") === "on",
    status,
  };
  for (const k of PROJECT_FIELDS) {
    values[`${k}Pt`] = orNull(str(f, `${k}Pt`));
    values[`${k}En`] = orNull(str(f, `${k}En`));
  }
  values.titlePt = titlePt;

  const db = getDb();
  let target = id;
  const [prev] = id
    ? await db
        .select({ status: researchProjects.status })
        .from(researchProjects)
        .where(eq(researchProjects.id, id))
    : [];
  if (id && !prev) return { error: "Projeto não encontrado." };
  // Novo, ou mudou de grupo (ex.: terminou): fica no topo desse grupo.
  if (!id || prev.status !== status) {
    const group = await db
      .select({ sort: researchProjects.sort })
      .from(researchProjects)
      .where(eq(researchProjects.status, status));
    values.sort = Math.min(0, ...group.map((x) => x.sort)) - 10;
  }
  const v = values as typeof researchProjects.$inferInsert;
  if (id)
    await db.update(researchProjects).set(v).where(eq(researchProjects.id, id));
  else
    target = (
      await db
        .insert(researchProjects)
        .values(v)
        .returning({ id: researchProjects.id })
    )[0].id;
  await log(id ? "project-update" : "project-create", {
    id: target,
    title: titlePt,
  });
  refreshSite("/backoffice/site/projetos");
  if (!id) redirect(`/backoffice/site/projetos/${target}`);
  return {
    ok: v.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deleteProject(id: string) {
  await requireAdmin();
  const [p] = await getDb()
    .delete(researchProjects)
    .where(eq(researchProjects.id, id))
    .returning({ title: researchProjects.titlePt });
  await log("project-delete", { id, title: p?.title });
  refreshSite("/backoffice/site/projetos");
  redirect("/backoffice/site/projetos");
}

/** Passa um projeto de "a decorrer" para "passados" (ou volta), ficando no topo do novo grupo. */
export async function setProjectStatus(id: string, status: "ongoing" | "past") {
  await requireAdmin();
  const db = getDb();
  const group = await db
    .select({ sort: researchProjects.sort })
    .from(researchProjects)
    .where(eq(researchProjects.status, status));
  const [p] = await db
    .update(researchProjects)
    .set({ status, sort: Math.min(0, ...group.map((x) => x.sort)) - 10 })
    .where(eq(researchProjects.id, id))
    .returning({ title: researchProjects.titlePt });
  await log("project-status", { id, title: p?.title, status });
  refreshSite("/backoffice/site/projetos");
}

/** Nova ordem de um grupo (a decorrer / passados), ao arrastar no backoffice. */
export async function reorderProjects(
  status: "ongoing" | "past",
  ids: string[],
) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: researchProjects.id })
    .from(researchProjects)
    .where(eq(researchProjects.status, status));
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, id, sort) =>
      t
        .update(researchProjects)
        .set({ sort })
        .where(eq(researchProjects.id, id)),
  );
  if (!r.error) refreshSite("/backoffice/site/projetos");
  return r;
}

/* ---------------- Publicações ---------------- */

export async function savePublication(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  await requireAdmin();
  const citation = str(f, "citation").replace(/\s*\n\s*/g, " ");
  if (!citation) return { error: "A referência é obrigatória." };
  const kind = str(f, "kind");
  if (kind !== "article" && kind !== "book") return { error: "Tipo inválido." };
  const year = Number(str(f, "year"));
  if (!Number.isInteger(year) || year < 1900 || year > 2100)
    return { error: "Ano inválido." };
  const url = str(f, "url");
  if (url && !/^https?:\/\/\S+$/.test(url))
    return { error: "A ligação tem de começar por https:// (ou http://)." };

  let cover: string | null | undefined;
  const file = f.get("cover");
  if (file instanceof File && file.size > 0) {
    try {
      cover = await uploadImage(file, "capas", {
        maxSize: 600,
        name: `${year}-${citation.slice(0, 40)}`,
      });
    } catch (e) {
      return {
        error: e instanceof UploadError ? e.message : "Falha a guardar a capa.",
      };
    }
  } else if (f.get("removeCover") === "on") cover = null;

  const db = getDb();
  const values: typeof publications.$inferInsert = {
    active: f.get("active") === "on",
    kind,
    year,
    citation,
    url: orNull(url),
    ...(cover !== undefined ? { cover } : {}),
  };
  const [prev] = id
    ? await db
        .select({ kind: publications.kind, year: publications.year })
        .from(publications)
        .where(eq(publications.id, id))
    : [];
  if (id && !prev) return { error: "Publicação não encontrada." };
  // Nova, ou mudou de ano/tipo: fica no fim desse ano.
  if (!id || prev.kind !== kind || prev.year !== year) {
    const group = await db
      .select({ sort: publications.sort })
      .from(publications)
      .where(and(eq(publications.kind, kind), eq(publications.year, year)));
    values.sort = Math.max(0, ...group.map((x) => x.sort)) + 10;
  }
  let target = id;
  if (id)
    await db.update(publications).set(values).where(eq(publications.id, id));
  else
    target = (
      await db
        .insert(publications)
        .values(values)
        .returning({ id: publications.id })
    )[0].id;
  await log(id ? "publication-update" : "publication-create", {
    id: target,
    year,
    citation: citation.slice(0, 120),
  });
  refreshSite("/backoffice/site/producao");
  if (!id) redirect(`/backoffice/site/producao/${target}?ok=1`);
  return {
    ok: values.active
      ? "Guardado. Já aparece no site."
      : "Guardado (oculto: não aparece no site).",
  };
}

export async function deletePublication(id: string) {
  await requireAdmin();
  const [p] = await getDb()
    .delete(publications)
    .where(eq(publications.id, id))
    .returning({
      year: publications.year,
      kind: publications.kind,
      citation: publications.citation,
    });
  await log("publication-delete", {
    id,
    year: p?.year,
    citation: p?.citation.slice(0, 120),
  });
  refreshSite("/backoffice/site/producao");
  redirect(
    `/backoffice/site/producao${p?.kind === "book" ? "?tipo=livros" : ""}`,
  );
}

/** Nova ordem dentro de um ano (artigos ou livros), ao arrastar no backoffice. */
export async function reorderPublications(
  kind: "article" | "book",
  year: number,
  ids: string[],
) {
  await requireAdmin();
  const group = await getDb()
    .select({ id: publications.id })
    .from(publications)
    .where(and(eq(publications.kind, kind), eq(publications.year, year)));
  const r = await saveOrder(
    ids,
    group.map((x) => x.id),
    (t, id, sort) =>
      t.update(publications).set({ sort }).where(eq(publications.id, id)),
  );
  if (!r.error) refreshSite("/backoffice/site/producao");
  return r;
}
