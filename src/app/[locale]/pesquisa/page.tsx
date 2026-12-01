import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { PageHero } from "@/components/site/PageHero";
import { PageMotion } from "@/components/site/SiteMotion";
import { Marked } from "@/components/search/Marked";
import { searchSite } from "@/lib/search";
import { pageMetadata } from "@/lib/seo";
import { SEARCH_TYPES, type SearchLocale, type SearchType } from "@/types/search";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[]; tipo?: string | string[] }>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: Pick<Props, "params">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Search" });
  return pageMetadata({ locale, path: "/pesquisa", title: t("label"), noindex: true });
}

/** Resultados da pesquisa. Os filtros são ligações (?tipo=…): funcionam sem JavaScript. */
export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Search");
  const sp = await searchParams;
  const query = one(sp.q).trim().slice(0, 100);
  const tipo = one(sp.tipo);
  const filter = SEARCH_TYPES.includes(tipo as SearchType) ? (tipo as SearchType) : null;

  const all = query ? await searchSite(locale as SearchLocale, query) : [];
  const hits = filter ? all.filter((h) => h.type === filter) : all;
  const counts = Object.fromEntries(SEARCH_TYPES.map((k) => [k, all.filter((h) => h.type === k).length]));
  const href = (f: SearchType | null) => ({ pathname: "/pesquisa", query: f ? { q: query, tipo: f } : { q: query } });

  return (
    <>
      <PageHero crumb={t("label")} eyebrow={t("eyebrow")} title={query ? t("resultsFor", { query }) : t("label")} />
      <section className="sec srp" id="resultados">
        <div className="container">
          <form role="search" action={`/${locale}/pesquisa`} className="srp-form">
            <input name="q" type="search" defaultValue={query} aria-label={t("label")} placeholder={t("placeholder")} enterKeyHint="search" autoComplete="off" />
            {filter && <input type="hidden" name="tipo" value={filter} />}
            <button type="submit" className="btn btn-az">
              {t("submitLabel")}
            </button>
          </form>

          {!query && <p className="srp-note">{t("emptyState")}</p>}

          {query && (
            <>
              <p className="srp-count" role="status">
                {t("resultsCount", { count: hits.length })}
              </p>
              {all.length > 0 && (
                <nav className="srp-filters" aria-label={t("filtersLabel")}>
                  <Link href={href(null)} aria-current={filter === null ? "page" : undefined} className={filter === null ? "on" : undefined}>
                    {t("filterAll")} <span>{all.length}</span>
                  </Link>
                  {SEARCH_TYPES.filter((k) => counts[k] > 0).map((k) => (
                    <Link key={k} href={href(k)} aria-current={filter === k ? "page" : undefined} className={filter === k ? "on" : undefined}>
                      {t(`filter.${k}`)} <span>{counts[k]}</span>
                    </Link>
                  ))}
                </nav>
              )}

              {hits.length === 0 ? (
                <div className="srp-none">
                  <p>{t("noResults", { query })}</p>
                  <p>{t("noResultsHelp")}</p>
                </div>
              ) : (
                <ol className="srp-list">
                  {hits.slice(0, 100).map((h) => (
                    <li key={h.id}>
                      <div className="srp-type">{h.context ? `${t(`type.${h.type}`)} · ${h.context}` : t(`type.${h.type}`)}</div>
                      <h2>
                        <Link href={h.url}>
                          <Marked text={h.title} marks={h.titleMarks} />
                        </Link>
                      </h2>
                      {h.text && (
                        <p>
                          <Marked text={h.text} marks={h.textMarks} />
                        </p>
                      )}
                      {h.external && (
                        <a className="link-arrow" href={h.external} rel="noopener" target="_blank">
                          {t("external")} <span className="sr-only">{t("newTab")}</span>
                          <span className="ar" aria-hidden="true">
                            ↗
                          </span>
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </div>
      </section>
      <PageMotion />
    </>
  );
}
