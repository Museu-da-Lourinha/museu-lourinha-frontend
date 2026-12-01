import { setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { PageHero } from "@/components/site/PageHero";
import { SubNav } from "@/components/site/SubNav";
import { NextPage } from "@/components/site/NextPage";
import { PageMotion } from "@/components/site/SiteMotion";
import { BlockView } from "@/components/investigacao/Blocks";
import type { InvestigacaoContent } from "@/components/investigacao/types";
import pt from "@/content/investigacao/pt.json";
import en from "@/content/investigacao/en.json";
import { teamCards } from "@/lib/site/team";

/**
 * Investigação Científica. O conteúdo (equipa, projetos, publicações, coleções)
 * é extenso, por isso vive em src/content/investigacao/{pt,en}.json em vez de
 * messages/ — extraído 1:1 do protótipo.
 *
 * A Equipa de Investigação vem da base de dados (backoffice → Site → Equipa de
 * investigação). Se a base de dados falhar, mostra a equipa do ficheiro.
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
  return { title: CONTENT[locale]?.hero.title };
}

/** Substitui os cartões da equipa pelos da base de dados. */
async function withDynamicTeam(c: InvestigacaoContent, locale: string): Promise<InvestigacaoContent> {
  let cards;
  try {
    cards = await teamCards(locale);
  } catch (e) {
    console.error("[investigacao] equipa da base de dados indisponível; a usar o ficheiro", e);
    return c;
  }
  return {
    ...c,
    sections: c.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.t === "team" ? { ...b, cards } : b)) })),
  };
}

/** O NextPage recebe hrefs sem prefixo de idioma (o Link acrescenta-o). */
const stripLocale = (href: string) => href.replace(/^\/(pt|en)(?=\/|$)/, "") || "/";

export default async function InvestigacaoPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const c = await withDynamicTeam(CONTENT[locale], locale);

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
      <PageMotion />
    </>
  );
}
