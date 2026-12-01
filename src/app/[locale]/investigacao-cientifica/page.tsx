import { setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BreadcrumbJsonLd } from "@/components/site/JsonLd";
import { excerpt, pageMetadata } from "@/lib/seo";
import { BlockView } from "@/components/investigacao/Blocks";
import type { AccItem, InvestigacaoContent } from "@/components/investigacao/types";
import pt from "@/content/investigacao/pt.json";
import en from "@/content/investigacao/en.json";
import { teamCards } from "@/lib/site/team";
import { researchContent } from "@/lib/site/research";

/**
 * Investigação Científica. O conteúdo (equipa, projetos, publicações, coleções)
 * é extenso, por isso vive em src/content/investigacao/{pt,en}.json em vez de
 * messages/ — extraído 1:1 do protótipo.
 *
 * A Equipa de Investigação, os Projetos e a Produção Científica vêm da base de dados
 * (backoffice → Site). Se a base de dados falhar, mostra o conteúdo do ficheiro.
 */

/** Atualizada ao gravar no backoffice (revalidatePath); de 5 em 5 min por segurança. */
export const revalidate = 300;
const CONTENT: Record<string, InvestigacaoContent> = {
  pt: pt as InvestigacaoContent,
  en: en as InvestigacaoContent,
};

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const c = CONTENT[locale];
  if (!c) return {};
  return pageMetadata({ locale, path: "/investigacao-cientifica", title: c.hero.title, description: excerpt(firstProse(c)) });
}

/** Primeiro parágrafo de texto da página (para a meta description). */
function firstProse(c: InvestigacaoContent): string | undefined {
  const html = JSON.stringify(c.sections[0]?.blocks ?? []).match(/"html":"((?:[^"\\]|\\.)*)"/)?.[1];
  return html ? (JSON.parse(`"${html}"`) as string).split("</p>")[0] : undefined;
}

/** Substitui um bloco de acordeões (o n-ésimo da secção) pelos itens da base de dados. */
function replaceAccs(c: InvestigacaoContent, sectionId: string, lists: AccItem[][], keys?: [string, string][]): InvestigacaoContent {
  return {
    ...c,
    sections: c.sections.map((s) => {
      if (s.id !== sectionId) return s;
      let n = 0;
      const blocks = s.blocks.map((b) => {
        if (b.t === "accs") return { ...b, items: lists[n++] ?? b.items };
        if (b.t === "keys" && keys) return { ...b, items: b.items.map((it, i) => [keys[i]?.[0] ?? it[0], it[1]] as [string, string]) };
        return b;
      });
      // Um grupo que fique vazio (ex.: nenhum projeto a decorrer) sai com o título.
      const out = blocks.filter((b, i) => !(b.t === "accs" && !b.items.length) && !(b.t === "h3" && blocks[i + 1]?.t === "accs" && !(blocks[i + 1] as { items: unknown[] }).items.length));
      return { ...s, blocks: out };
    }),
  };
}

/** Equipa, projetos e produção científica vêm da base de dados; se falhar, ficam os do ficheiro. */
async function withDynamicContent(c: InvestigacaoContent, locale: string): Promise<InvestigacaoContent> {
  try {
    const cards = await teamCards(locale);
    c = { ...c, sections: c.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.t === "team" ? { ...b, cards } : b)) })) };
  } catch (e) {
    console.error("[investigacao] equipa da base de dados indisponível; a usar o ficheiro", e);
  }
  try {
    const r = await researchContent(locale);
    c = replaceAccs(c, "projectos-de-investigacao", [r.ongoing, r.past]);
    c = replaceAccs(c, "artigos-cientificos", [r.articles, r.books], [[String(r.counts.articles), ""], [String(r.counts.books), ""], [r.counts.range, ""]]);
  } catch (e) {
    console.error("[investigacao] projetos/publicações da base de dados indisponíveis; a usar o ficheiro", e);
  }
  return c;
}

/** O NextPage recebe hrefs sem prefixo de idioma (o Link acrescenta-o). */
const stripLocale = (href: string) => href.replace(/^\/(pt|en)(?=\/|$)/, "") || "/";

export default async function InvestigacaoPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const c = await withDynamicContent(CONTENT[locale], locale);

  return (
    <>
      <PageHero crumb={c.hero.crumb} eyebrow={c.hero.eyebrow} title={c.hero.title} art={c.hero.art} />
      <SubNav label={c.subnav.label} items={c.subnav.items.map(([id, label]) => ({ id, label }))} />

      {c.sections.map((s) => (
        <section key={s.id} className={s.cls} id={s.id}>
          <div className="container">
            {s.shead && (
              <div className="shead reveal">
                <div className="eyebrow">{s.shead.eyebrow}</div>
                <h2>{s.shead.title}</h2>
              </div>
            )}
            {s.blocks.map((b, k) => (
              <BlockView key={k} block={b} />
            ))}
          </div>
        </section>
      ))}

      <NextPage href={stripLocale(c.next.href)} small={c.next.small} label={c.next.label} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: c.hero.crumb, path: "/investigacao-cientifica" }]} />
      <PageMotion />
    </>
  );
}
