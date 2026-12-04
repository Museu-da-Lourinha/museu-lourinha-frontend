import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { publications, researchProjects } from "@/lib/db/schema";
import type { AccItem } from "@/components/investigacao/types";
import { linkify } from "./team";

/**
 * Projetos de investigação e produção científica: do texto simples do backoffice
 * para o HTML dos acordeões do protótipo.
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const attr = (s: string) => esc(s).replace(/"/g, "&quot;");
const paras = (s: string | null) =>
  (s ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => linkify(p).replace(/\n/g, "<br/>"));

type Lang = "pt" | "en";
const L = {
  pt: {
    researchers: "Investigadores envolvidos:",
    institutions: "Instituições envolvidas:",
    period: "Período de execução:",
    amount: "Montante:",
    article: "Ver artigo",
    book: "Ver livro",
    newTab: "(abre num novo separador)",
  },
  en: {
    researchers: "Involved researchers:",
    institutions: "Involved institutions:",
    period: "Execution Period:",
    amount: "Funding Amount:",
    article: "View article",
    book: "View book",
    newTab: "(opens in a new tab)",
  },
} as const;

export type Project = typeof researchProjects.$inferSelect;
export type Publication = typeof publications.$inferSelect;

/** Sem título em inglês, o site em inglês mostra o projeto todo em português. */
function projectFields(p: Project, lang: Lang) {
  const en = lang === "en" && !!p.titleEn;
  const f = (k: "title" | "funding" | "desc" | "researchers" | "institutions" | "period" | "amount" | "footnote") =>
    ((en ? p[`${k}En`] : p[`${k}Pt`]) ?? "").trim();
  return { f, labels: L[en ? "en" : "pt"] };
}

export function projectItem(p: Project, lang: Lang): AccItem {
  const { f, labels } = projectFields(p, lang);
  const meta = (["researchers", "institutions", "period", "amount"] as const)
    .filter((k) => f(k))
    .map((k) => `<li><b>${labels[k]}</b> ${esc(f(k))}</li>`)
    .join("");
  const body =
    (f("funding") ? `<p class="fund">${esc(f("funding"))}</p>` : "") +
    paras(f("desc"))
      .map((p) => `<p>${p}</p>`)
      .join("") +
    (meta ? `<ul class="meta">${meta}</ul>` : "") +
    paras(f("footnote"))
      .map((p) => `<p class="footnote">${p}</p>`)
      .join("");
  return { title: esc(f("title")), bodyCls: "", body };
}

/**
 * Cada publicação é um bloco inteiro: com endereço, o bloco todo é a ligação
 * (fundo ao passar o rato e seta à direita), em vez de um "Ver artigo" no fim.
 */
function pubLi(p: Publication, lang: Lang): string {
  const cover = p.cover ? `<img alt="" class="cover" src="${attr(p.cover)}"/>` : "";
  const text = `<span class="pub-tx">${esc(p.citation)}</span>`;
  if (!p.url) return `<li><div class="pub">${cover}${text}</div></li>`;
  const label = L[lang][p.kind === "book" ? "book" : "article"];
  return (
    `<li><a class="pub" href="${attr(p.url)}" rel="noopener" target="_blank">${cover}${text}` +
    `<span class="pub-go" aria-hidden="true">↗</span><span class="sr-only"> ${label} ${L[lang].newTab}</span></a></li>`
  );
}

/** Um acordeão por ano, do mais recente para o mais antigo. */
export function publicationItems(list: Publication[], kind: "article" | "book", lang: Lang): AccItem[] {
  const byYear = new Map<number, Publication[]>();
  for (const p of list.filter((x) => x.kind === kind)) byYear.set(p.year, [...(byYear.get(p.year) ?? []), p]);
  const cls = kind === "book" ? "pubs books" : "pubs";
  return [...byYear.keys()]
    .sort((a, b) => b - a)
    .map((y) => ({ title: String(y), bodyCls: "", body: `<ul class="${cls}">${byYear.get(y)!.map((p) => pubLi(p, lang)).join("")}</ul>` }));
}

export const PUB_ORDER = [asc(publications.year), asc(publications.sort)] as const;
export const PROJECT_ORDER = [asc(researchProjects.sort), asc(researchProjects.titlePt)] as const;

export async function researchContent(locale: string) {
  const lang: Lang = locale === "en" ? "en" : "pt";
  const db = getDb();
  const [projects, pubs] = await Promise.all([
    db.select().from(researchProjects).where(eq(researchProjects.active, true)).orderBy(...PROJECT_ORDER),
    db.select().from(publications).where(eq(publications.active, true)).orderBy(...PUB_ORDER),
  ]);
  const years = pubs.map((p) => p.year);
  const range = years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—";
  return {
    ongoing: projects.filter((p) => p.status === "ongoing").map((p) => projectItem(p, lang)),
    past: projects.filter((p) => p.status !== "ongoing").map((p) => projectItem(p, lang)),
    articles: publicationItems(pubs, "article", lang),
    books: publicationItems(pubs, "book", lang),
    counts: { articles: pubs.filter((p) => p.kind === "article").length, books: pubs.filter((p) => p.kind === "book").length, range },
  };
}
