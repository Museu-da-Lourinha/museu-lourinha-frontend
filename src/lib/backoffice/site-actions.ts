"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, siteHighlights } from "@/lib/db/schema";
import type { FormState } from "./catalog-actions";
import { imageFromForm } from "./image-field";

/** Conteúdos do site (Administração). */

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (v: string) => v || null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function saveHighlight(
  id: string | null,
  _: FormState,
  f: FormData,
): Promise<FormState> {
  const staff = await requireAdmin();
  const titlePt = str(f, "titlePt");
  if (!titlePt) return { error: "O título em português é obrigatório." };
  const startsOn = str(f, "startsOn");
  const endsOn = str(f, "endsOn");
  if (
    (startsOn && !DATE.test(startsOn)) ||
    (endsOn && !DATE.test(endsOn)) ||
    (startsOn && endsOn && endsOn < startsOn)
  )
    return { error: "Datas inválidas." };
  const ctaLink = str(f, "ctaLink");
  const img = await imageFromForm(f, "image", {
    folder: "destaques",
    title: titlePt,
    maxSize: 1200,
  });
  if ("error" in img) return { error: img.error };
  if (ctaLink && !ctaLink.startsWith("/") && !ctaLink.startsWith("https://"))
    return {
      error: "Ligação: caminho do site (ex.: /visitar) ou endereço https://",
    };

  const values = {
    enabled: f.get("enabled") === "on",
    startsOn: orNull(startsOn),
    endsOn: orNull(endsOn),
    eyebrowPt: orNull(str(f, "eyebrowPt")),
    eyebrowEn: orNull(str(f, "eyebrowEn")),
    titlePt,
    titleEn: orNull(str(f, "titleEn")),
    textPt: orNull(str(f, "textPt")),
    textEn: orNull(str(f, "textEn")),
    image: img.image,
    ctaTextPt: orNull(str(f, "ctaTextPt")),
    ctaTextEn: orNull(str(f, "ctaTextEn")),
    ctaLink: orNull(ctaLink),
  };
  const db = getDb();
  let target = id;
  if (id)
    await db
      .update(siteHighlights)
      .set(values)
      .where(eq(siteHighlights.id, id));
  else
    target = (
      await db
        .insert(siteHighlights)
        .values(values)
        .returning({ id: siteHighlights.id })
    )[0].id;
  await db
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: id ? "highlight-update" : "highlight-create",
      details: { id: target, title: titlePt },
    });
  revalidatePath("/backoffice/site/destaques");
  if (!id) redirect(`/backoffice/site/destaques/${target}`);
  return {
    ok: values.enabled
      ? "Guardado. Já aparece no site (pode levar até 1 minuto)."
      : "Guardado (desligado: não aparece no site).",
  };
}

export async function deleteHighlight(id: string) {
  const staff = await requireAdmin();
  await getDb().delete(siteHighlights).where(eq(siteHighlights.id, id));
  await getDb()
    .insert(auditLog)
    .values({
      userId: staff.id,
      userEmail: staff.email,
      action: "highlight-delete",
      details: { id },
    });
  revalidatePath("/backoffice/site/destaques");
  redirect("/backoffice/site/destaques");
}
