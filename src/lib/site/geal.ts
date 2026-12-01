import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { gealBodies, gealDocuments } from "@/lib/db/schema";
import { initialsOf } from "./initials";

/**
 * Órgãos Sociais e documentos da Assembleia Geral da página GEAL, editados no
 * backoffice (Site → GEAL). Mesmo formato que o conteúdo antigo em messages,
 * para a página não mudar.
 */
export type GealBody = { title: string; fund: string; members: [string, string, string][] };
export type GealYear = { year: string; groups: { title: string; docs: [string, string][] }[] };

export async function gealContent(locale: string) {
  const en = locale === "en";
  const db = getDb();
  const [bodies, docs] = await Promise.all([
    db.select().from(gealBodies).where(eq(gealBodies.active, true)).orderBy(asc(gealBodies.sort)),
    db.select().from(gealDocuments).where(eq(gealDocuments.active, true)).orderBy(asc(gealDocuments.year), asc(gealDocuments.sort)),
  ]);

  const outBodies: GealBody[] = bodies.map((b) => ({
    title: (en && b.titleEn) || b.titlePt,
    fund: (en && b.noteEn) || b.notePt || "",
    members: b.members.map((m) => [m.initials?.trim() || initialsOf(m.name), m.name, (en && m.roleEn) || m.rolePt]),
  }));

  // Anos do mais recente para o mais antigo; grupos pela ordem do 1.º documento.
  const byYear = new Map<number, Map<string, [string, string][]>>();
  for (const d of docs) {
    const g = (en && d.groupEn) || d.groupPt;
    const groups = byYear.get(d.year) ?? new Map<string, [string, string][]>();
    groups.set(g, [...(groups.get(g) ?? []), [(en && d.labelEn) || d.labelPt, d.file]]);
    byYear.set(d.year, groups);
  }
  const years: GealYear[] = [...byYear.keys()]
    .sort((a, b) => b - a)
    .map((y) => ({ year: String(y), groups: [...byYear.get(y)!.entries()].map(([title, list]) => ({ title, docs: list })) }));

  const ys = docs.map((d) => d.year);
  return {
    bodies: outBodies,
    years,
    counts: { bodies: outBodies.length, docs: docs.length, range: ys.length ? `${Math.min(...ys)}–${Math.max(...ys)}` : "" },
  };
}
