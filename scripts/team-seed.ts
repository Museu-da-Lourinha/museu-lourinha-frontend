/**
 * Carrega a equipa de investigação atual (src/content/investigacao/{pt,en}.json,
 * extraída do protótipo) para a base de dados. Só corre se a tabela estiver vazia.
 * Uso: npm run team:seed
 */
import { count } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import type { InvestigacaoContent, TeamCardData } from "@/components/investigacao/types";
import ptJson from "@/content/investigacao/pt.json";
import enJson from "@/content/investigacao/en.json";

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#8217;/g, "’");
const toLines = (html: string) => decode(html.split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, "").trim()).filter(Boolean).join("\n"));
const toParas = (html: string) =>
  decode(
    html
      .split(/<\/p>/i)
      .map((p) => p.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim())
      .filter(Boolean)
      .join("\n\n"),
  );
const cards = (c: unknown): TeamCardData[] => {
  for (const s of (c as InvestigacaoContent).sections) for (const b of s.blocks) if (b.t === "team") return b.cards;
  return [];
};

async function main() {
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(teamMembers);
  if (n > 0) {
    console.log(`A equipa já tem ${n} pessoas na base de dados: nada a fazer.`);
    process.exit(0);
  }
  const pt = cards(ptJson);
  const en = cards(enJson);
  const rows = pt.map((p, i) => {
    const e = en.find((x) => x.img.src === p.img.src) ?? en[i];
    const pos = p.img.style?.match(/object-position:\s*([^;]+)/)?.[1]?.trim() ?? null;
    return {
      sort: i * 10,
      namePt: p.name,
      nameEn: e?.name ?? null,
      rolePt: p.role,
      roleEn: e?.role ?? null,
      affPt: toLines(p.aff),
      affEn: e ? toLines(e.aff) : null,
      bioPt: toParas(p.bio),
      bioEn: e ? toParas(e.bio) : null,
      photo: p.img.src,
      photoPosition: pos,
    };
  });
  await db.insert(teamMembers).values(rows);
  console.log(`Equipa: ${rows.length} pessoas carregadas.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
