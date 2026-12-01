/**
 * Carrega os projetos de investigação e a produção científica atuais
 * (src/content/investigacao/{pt,en}.json, extraídos do protótipo) para a base de dados.
 * Cada tabela só é carregada se estiver vazia.
 * Uso: npm run research:seed
 */
import { count } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { publications, researchProjects } from "@/lib/db/schema";
import type { AccItem, InvestigacaoContent } from "@/components/investigacao/types";
import ptJson from "@/content/investigacao/pt.json";
import enJson from "@/content/investigacao/en.json";

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const text = (html: string) => decode(html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).trim();

/** Os acordeões de uma secção, pela ordem em que aparecem. */
const accs = (c: unknown, id: string): AccItem[][] =>
  (c as InvestigacaoContent).sections
    .find((s) => s.id === id)!
    .blocks.flatMap((b) => (b.t === "accs" ? [b.items] : []));

const META: Record<string, string> = {
  "Investigadores envolvidos:": "researchers",
  "Instituições envolvidas:": "institutions",
  "Período de execução:": "period",
  "Montante:": "amount",
  "Involved researchers:": "researchers",
  "Involved institutions:": "institutions",
  "Execution Period:": "period",
  "Funding Amount:": "amount",
};

function parseProject(body: string) {
  const out: Record<string, string | null> = { funding: null, desc: null, researchers: null, institutions: null, period: null, amount: null, footnote: null };
  out.funding = text(body.match(/<p class="fund">([\s\S]*?)<\/p>/)?.[1] ?? "") || null;
  const descs = [...body.replace(/<ul class="meta">[\s\S]*?<\/ul>/, "").matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1]));
  out.desc = descs.join("\n\n") || null;
  for (const m of body.matchAll(/<li><b>([\s\S]*?)<\/b>([\s\S]*?)<\/li>/g)) {
    const k = META[m[1].trim()];
    if (!k) throw new Error(`Etiqueta desconhecida: ${m[1]}`);
    out[k] = text(m[2]);
  }
  out.footnote = [...body.matchAll(/<p class="footnote">([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).join("\n\n") || null;
  return out;
}

async function seedProjects() {
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(researchProjects);
  if (n > 0) return console.log(`Projetos: já há ${n} na base de dados, nada a fazer.`);
  const pt = accs(ptJson, "projectos-de-investigacao");
  const en = accs(enJson, "projectos-de-investigacao");
  const rows = (["ongoing", "past"] as const).flatMap((status, g) =>
    pt[g].map((item, i) => {
      const p = parseProject(item.body ?? "");
      const e = en[g]?.[i] ? parseProject(en[g][i].body ?? "") : null;
      return {
        status,
        sort: i * 10,
        titlePt: text(item.title),
        titleEn: en[g]?.[i] ? text(en[g][i].title) : null,
        fundingPt: p.funding,
        fundingEn: e?.funding ?? null,
        descPt: p.desc,
        descEn: e?.desc ?? null,
        researchersPt: p.researchers,
        researchersEn: e?.researchers ?? null,
        institutionsPt: p.institutions,
        institutionsEn: e?.institutions ?? null,
        periodPt: p.period,
        periodEn: e?.period ?? null,
        amountPt: p.amount,
        amountEn: e?.amount ?? null,
        footnotePt: p.footnote,
        footnoteEn: e?.footnote ?? null,
      };
    }),
  );
  await db.insert(researchProjects).values(rows);
  console.log(`Projetos: ${rows.length} carregados.`);
}

const LI = /^(?:<img alt="" class="cover" src="([^"]+)"\/><span>)?([\s\S]*?)(?:<a href="([^"]+)"[^>]*>[^<]*<\/a>([\s\S]*?))?(?:<\/span>)?$/;

async function seedPublications() {
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(publications);
  if (n > 0) return console.log(`Publicações: já há ${n} na base de dados, nada a fazer.`);
  const [articles, books] = accs(ptJson, "artigos-cientificos");
  const rows: (typeof publications.$inferInsert)[] = [];
  for (const [kind, groups] of [["article", articles], ["book", books]] as const) {
    for (const g of groups) {
      const year = Number(g.title);
      const lis = [...(g.body ?? "").matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      // No protótipo, o início de uma referência ficou colado a seguir à ligação da
      // anterior (e o resto na linha seguinte): volta a juntar-se à referência certa.
      let carry = "";
      lis.forEach((li, i) => {
        const m = li.match(LI);
        if (!m) throw new Error(`Referência não reconhecida: ${li}`);
        const [, cover, cit, url, rest] = m;
        const citation = [carry, text(cit)].filter(Boolean).join(" ");
        rows.push({ kind, year, sort: i * 10, citation, url: url ? decode(url) : null, cover: cover ?? null });
        carry = rest ? text(rest) : "";
      });
      if (carry) throw new Error(`Texto solto no fim de ${year}: ${carry}`);
    }
  }
  await db.insert(publications).values(rows);
  console.log(`Publicações: ${rows.length} carregadas.`);
}

async function main() {
  await seedProjects();
  await seedPublications();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
