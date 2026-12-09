import { unstable_cache } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  gealBodies,
  gealDocuments,
  museumStaff,
  publications,
  researchProjects,
  teamMembers,
} from "@/lib/db/schema";
import { loadCatalog } from "@/lib/bilheteira/catalog.server";
import { loadShopSettings, loadStore } from "@/lib/shop/store.server";
import { mainCategoryOf, tx as stx, txOrNull } from "@/lib/shop/store";
import { OWN_SHOP, tx } from "@/lib/bilheteira/catalog";
import { SITE_V2 } from "@/lib/features";
import type { InvestigacaoContent } from "@/components/investigacao/types";
import ptMessages from "../../../messages/pt.json";
import enMessages from "../../../messages/en.json";
import ptResearch from "@/content/investigacao/pt.json";
import enResearch from "@/content/investigacao/en.json";
import { fold, matchRanges, terms } from "./fold";
import type {
  SearchDoc,
  SearchHit,
  SearchLocale,
  SearchType,
} from "@/types/search";

/*
 * Pesquisa do site, sem serviços externos: um índice pequeno em memória com
 * o texto das páginas (messages/*.json e o conteúdo da Investigação) e o que
 * está na base de dados (equipa, projetos, publicações, visitas à venda).
 * Fica em cache 5 minutos; o backoffice invalida-o ao guardar (tag "search").
 */

type Messages = Record<string, unknown>;
const MESSAGES: Record<SearchLocale, Messages> = {
  pt: ptMessages,
  en: enMessages,
};
const RESEARCH: Record<SearchLocale, InvestigacaoContent> = {
  pt: ptResearch as unknown as InvestigacaoContent,
  en: enResearch as unknown as InvestigacaoContent,
};

/** Páginas e, para cada secção (âncora), a chave das mensagens com o seu texto. */
const PAGES: {
  ns: string;
  path: string;
  sections: [anchor: string, key: string][];
  pageKeys?: string[];
}[] = [
  {
    ns: "MuseuPage",
    path: "/museu",
    sections: [
      ["sobre-nos", "about"],
      ["missao", "mission"],
      ["exposicoes", "expo"],
      ["equipa", "team"],
    ],
  },
  {
    ns: "ExposicoesPage",
    path: "/exposicoes",
    sections: [
      ["paleontologia", "blocks.pal"],
      ["arqueologia", "blocks.arq"],
      ["etnografia", "blocks.etn"],
      ["jardim-jurassico", "blocks.jar"],
    ],
  },
  {
    ns: "VisitarPage",
    path: "/visitar",
    sections: [
      ["planear-visita", "plan"],
      ["bilheteira", "band"],
      ["visitas-escolares", "school"],
      ["onde-estamos", "where"],
      ["mapa-do-museu", "map"],
      ["acessibilidade", "access"],
      ["horario", "hours"],
    ],
  },
  {
    ns: "BilheteiraPage",
    path: "/bilheteira",
    sections: [],
    pageKeys: ["types"],
  },
  {
    ns: "GealPage",
    path: "/geal",
    sections: [
      ["historia-fundadores", "history"],
      ["areas-de-atuacao", "areas"],
      ["estatutos", "docs"],
    ],
  },
  {
    ns: "GuardioesPage",
    path: "/guardioes",
    sections: [
      ["ser-guardiao", "be"],
      ["formas-de-apoio", "ways"],
      ["junte-se-aos-guardioes", "join"],
    ],
  },
  {
    ns: "ApoiarPage",
    path: "/apoiar",
    sections: [
      ["apoie-a-sua-maneira", "way"],
      ["ser-voluntario", "vol"],
    ],
  },
  // A Loja do Museu só existe no site v2 (ver src/lib/features.ts).
  ...(SITE_V2
    ? [
        {
          ns: "LojaPage",
          path: "/loja-online",
          sections: [] as [anchor: string, key: string][],
          pageKeys: ["note", "cats"],
        },
      ]
    : []),
];

/** Chaves que não são texto visível (ou só repetem o título). */
const SKIP_KEY =
  /(^|[a-z])(alt|Alt|src|href|img|icon|art)$|^(meta|crumb|eyebrow|subnav|label|next|t|cls|bodyCls|id|style|more|bodies|years)$/;

const stripHtml = (s: string) =>
  s
    .replace(/<br\s*\/?>(<\/br>)?/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
const clean = (s: string) =>
  stripHtml(s)
    .replace(/\{[^}]*\}/g, "")
    .replace(/\s+/g, " ")
    .trim();

function strings(v: unknown, key = ""): string[] {
  if (SKIP_KEY.test(key)) return [];
  if (typeof v === "string") return [clean(v)];
  if (Array.isArray(v)) return v.flatMap((x) => strings(x));
  if (v && typeof v === "object")
    return Object.entries(v).flatMap(([k, x]) => strings(x, k));
  return [];
}

const get = (o: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>(
      (x, k) => (x as Record<string, unknown> | undefined)?.[k],
      o,
    );
const join = (parts: (string | null | undefined)[]) =>
  parts
    .map((p) => clean(p ?? ""))
    .filter(Boolean)
    .join(" · ");

function pageDocs(locale: SearchLocale): SearchDoc[] {
  const m = MESSAGES[locale];
  const docs: SearchDoc[] = [];
  for (const p of PAGES) {
    const ns = m[p.ns] as Record<string, unknown>;
    const pageTitle = clean(String(ns.title ?? ns.meta));
    const subnav = (ns.subnav ?? {}) as Record<string, unknown>;
    const items = Array.isArray(subnav.items)
      ? Object.fromEntries(subnav.items as [string, string][])
      : subnav;
    docs.push({
      id: `page:${p.path}`,
      type: "page",
      title: pageTitle,
      context: null,
      text: join([
        ns.lead as string,
        ...(p.pageKeys ?? []).flatMap((k) => strings(get(ns, k))),
      ]),
      url: p.path,
    });
    for (const [anchor, key] of p.sections) {
      const sec = get(ns, key) as Record<string, unknown> | undefined;
      if (!sec) continue;
      docs.push({
        id: `page:${p.path}#${anchor}`,
        type: "page",
        title: clean(String(items[anchor] ?? sec.title ?? sec.tag ?? anchor)),
        context: pageTitle,
        text: join(strings(sec)),
        url: `${p.path}#${anchor}`,
      });
    }
  }

  // Investigação Científica: o texto fixo de cada secção. Equipa, projetos e
  // publicações vêm da base de dados (ver abaixo), com uma entrada por item.
  const r = RESEARCH[locale];
  const rTitle = clean(r.hero.title);
  const labels = Object.fromEntries(r.subnav.items);
  docs.push({
    id: "page:/investigacao-cientifica",
    type: "page",
    title: rTitle,
    context: null,
    text: clean(r.hero.eyebrow),
    url: "/investigacao-cientifica",
  });
  for (const s of r.sections) {
    const fromDb =
      s.id === "projectos-de-investigacao" || s.id === "artigos-cientificos";
    const blocks = s.blocks.filter(
      (b) => b.t !== "team" && !(fromDb && b.t === "accs"),
    );
    docs.push({
      id: `page:/investigacao-cientifica#${s.id}`,
      type: "page",
      title: clean(labels[s.id] ?? s.id),
      context: rTitle,
      text: join(strings(blocks)),
      url: `/investigacao-cientifica#${s.id}`,
    });
  }
  return docs;
}

async function dbDocs(locale: SearchLocale): Promise<SearchDoc[]> {
  const en = locale === "en";
  const db = getDb();
  const [bodies, gdocs, staff, team, projects, pubs, catalog] =
    await Promise.all([
      db
        .select()
        .from(gealBodies)
        .where(eq(gealBodies.active, true))
        .orderBy(asc(gealBodies.sort)),
      db
        .select()
        .from(gealDocuments)
        .where(eq(gealDocuments.active, true))
        .orderBy(asc(gealDocuments.year), asc(gealDocuments.sort)),
      db
        .select()
        .from(museumStaff)
        .where(eq(museumStaff.active, true))
        .orderBy(asc(museumStaff.sort)),
      db
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.active, true))
        .orderBy(asc(teamMembers.sort)),
      db
        .select()
        .from(researchProjects)
        .where(eq(researchProjects.active, true))
        .orderBy(asc(researchProjects.sort)),
      db
        .select()
        .from(publications)
        .where(eq(publications.active, true))
        .orderBy(asc(publications.year), asc(publications.sort)),
      loadCatalog(),
    ]);
  const r = RESEARCH[locale];
  const labels = Object.fromEntries(r.subnav.items);
  const L = (id: string) => clean(labels[id] ?? id);
  const docs: SearchDoc[] = [];

  const museuTeam = clean(
    String(
      (MESSAGES[locale].MuseuPage as Record<string, Record<string, string>>)
        .team.staffTitle,
    ),
  );
  // GEAL: órgãos sociais (com os membros) e documentos da Assembleia Geral (só na página PT, por agora).
  const geal = clean(
    String((MESSAGES[locale].GealPage as Record<string, string>).title),
  );
  if (locale === "pt") {
    for (const b of bodies) {
      docs.push({
        id: `geal-body:${b.id}`,
        type: "page",
        title: b.titlePt,
        context: geal,
        text: join([
          b.notePt,
          ...b.members.map((m) => `${m.name} (${m.rolePt})`),
        ]),
        url: "/geal#orgaos-sociais",
      });
    }
    for (const d of gdocs) {
      docs.push({
        id: `geal-doc:${d.id}`,
        type: "page",
        title: d.labelPt,
        context: `${geal} · ${d.year}`,
        text: d.groupPt,
        url: "/geal#assembleia-geral",
        external: d.file,
      });
    }
  }
  for (const p of staff) {
    docs.push({
      id: `staff:${p.id}`,
      type: "team",
      title: p.name,
      context: join([(en && p.roleEn) || p.rolePt]),
      text: museuTeam,
      url: "/museu#equipa",
    });
  }
  for (const t of team) {
    docs.push({
      id: `team:${t.id}`,
      type: "team",
      title: (en && t.nameEn) || t.namePt,
      context: join([(en && t.roleEn) || t.rolePt]),
      text: join([(en && t.affEn) || t.affPt, (en && t.bioEn) || t.bioPt]),
      url: "/investigacao-cientifica#equipa-de-investigacao",
    });
  }
  for (const p of projects) {
    const e = en && !!p.titleEn;
    docs.push({
      id: `project:${p.id}`,
      type: "project",
      title: (e ? p.titleEn : p.titlePt) ?? p.titlePt,
      context: L("projectos-de-investigacao"),
      text: join(
        e
          ? [
              p.fundingEn,
              p.descEn,
              p.researchersEn,
              p.institutionsEn,
              p.periodEn,
            ]
          : [
              p.fundingPt,
              p.descPt,
              p.researchersPt,
              p.institutionsPt,
              p.periodPt,
            ],
      ),
      url: "/investigacao-cientifica#projectos-de-investigacao",
    });
  }
  for (const p of pubs) {
    docs.push({
      id: `publication:${p.id}`,
      type: "publication",
      title: p.citation,
      context: `${L("artigos-cientificos")} · ${p.year}`,
      text: "",
      url: "/investigacao-cientifica#artigos-cientificos",
      external: p.url,
    });
  }
  if (OWN_SHOP) {
    for (const p of catalog.filter((x) => x.active)) {
      docs.push({
        id: `visit:${p.slug}`,
        type: "visit",
        title: tx(p.name, locale),
        context: null,
        text: join(
          [...p.description, ...p.highlights, ...p.details].map((x) =>
            tx(x, locale),
          ),
        ),
        url: `/bilheteira/${p.slug}`,
      });
    }
  }
  // Loja Online: só com a loja aberta ao público.
  const shop = await loadShopSettings();
  if (SITE_V2 && shop.open) {
    const store = await loadStore();
    for (const p of store.products) {
      const where = mainCategoryOf(store, p);
      docs.push({
        id: `product:${p.id}`,
        type: "product",
        title: stx(p.name, locale),
        context: where ? stx(where.main.name, locale) : null,
        text: join([
          txOrNull(p.subtitle, locale),
          txOrNull(p.desc, locale),
          p.sku,
          p.ean,
        ]),
        url: `/loja-online/produto/${p.slug}`,
      });
    }
  }
  return docs;
}

const loadDocs = unstable_cache(
  async (locale: SearchLocale): Promise<SearchDoc[]> => {
    let fromDb: SearchDoc[] = [];
    try {
      fromDb = await dbDocs(locale);
    } catch (e) {
      // Sem base de dados, a pesquisa continua a encontrar as páginas.
      console.error("search: base de dados indisponível", e);
    }
    return [...pageDocs(locale), ...fromDb];
  },
  ["search-docs-v5"],
  { revalidate: 300, tags: ["search"] },
);

const TYPE_WEIGHT: Record<SearchType, number> = {
  page: 3,
  visit: 3,
  product: 2,
  project: 2,
  team: 2,
  publication: 0,
};
const EXCERPT = 180;

/** Um pedaço do texto à volta da primeira ocorrência, cortado em palavras inteiras. */
function excerpt(text: string, ts: string[]): string {
  if (!text) return "";
  if (text.length <= EXCERPT) return text;
  const f = fold(text);
  const first = Math.min(
    ...ts.map((t) => f.indexOf(t)).filter((i) => i >= 0),
    Infinity,
  );
  if (!Number.isFinite(first) || first < EXCERPT * 0.6)
    return text.slice(0, text.lastIndexOf(" ", EXCERPT)) + "…";
  let start = text.lastIndexOf(" ", first - 50);
  start = start < 0 ? 0 : start + 1;
  const end = text.lastIndexOf(" ", start + EXCERPT);
  return "…" + text.slice(start, end > first ? end : start + EXCERPT) + "…";
}

/**
 * Plurais e variações simples (PT/EN): "escolas" encontra "escolares",
 * "coleções" encontra "coleção", "fósseis" encontra "fóssil".
 */
const stem = (t: string) => {
  const s = t.replace(/(oes|aos|ao|ais|eis|es|s)$/, "");
  return s.length >= 4 ? s : t;
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Todos os termos têm de aparecer (no título, no contexto ou no texto). */
export async function searchSite(
  locale: SearchLocale,
  q: string,
): Promise<SearchHit[]> {
  const ts = terms(q);
  if (!ts.length) return [];
  const stems = ts.map(stem);
  const docs = await loadDocs(locale);
  const hits: { score: number; hit: SearchHit }[] = [];
  for (const d of docs) {
    const title = fold(d.title);
    const ctx = fold(d.context ?? "");
    const body = fold(d.text);
    // Numa publicação o "título" é a referência inteira: conta como texto.
    const titleHit = d.type === "publication" ? 4 : title.length < 60 ? 30 : 15;
    let score = TYPE_WEIGHT[d.type];
    let ok = true;
    stems.forEach((t, i) => {
      if (!ok) return;
      const word = new RegExp(`(^|[^a-z0-9])${esc(t)}`);
      if (word.test(title)) score += titleHit;
      else if (title.includes(t)) score += 6;
      else if (ctx.includes(t)) score += 5;
      else if (body.includes(t)) score += word.test(body) ? 3 : 1;
      else ok = false;
      if ((title + " " + body).includes(ts[i])) score += 1;
    });
    if (!ok) continue;
    const ex = excerpt(d.text, stems);
    hits.push({
      score,
      hit: {
        ...d,
        text: ex,
        titleMarks: matchRanges(d.title, stems),
        textMarks: matchRanges(ex, stems),
      },
    });
  }
  return hits.sort((a, b) => b.score - a.score).map((h) => h.hit);
}
