/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { desc, asc } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { publications } from "@/lib/db/schema";
import { reorderPublications } from "@/lib/backoffice/research-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Produção científica" };

type SP = Promise<{ tipo?: string; q?: string }>;

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function ProducaoPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("site.producao");
  const { tipo, q = "" } = await searchParams;
  const kind = tipo === "livros" ? "book" : "article";
  const all = await getDb().select().from(publications).orderBy(desc(publications.year), asc(publications.sort));
  const visible = all.filter((p) => p.active);
  const years = visible.map((p) => p.year);
  const ofKind = all.filter((p) => p.kind === kind);
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const list = terms.length ? ofKind.filter((p) => terms.every((t) => norm(`${p.year} ${p.citation} ${p.url ?? ""}`).includes(t))) : ofKind;
  const byYear = new Map<number, typeof list>();
  for (const p of list) byYear.set(p.year, [...(byYear.get(p.year) ?? []), p]);
  const base = `/backoffice/site/producao${kind === "book" ? "?tipo=livros" : ""}`;

  return (
    <>
      <h1 className="bo-h1">Produção científica</h1>
      <p className="bo-sub">
        Página <a href="/pt/investigacao-cientifica#artigos-cientificos" rel="noreferrer" target="_blank">Investigação Científica ↗</a>. As
        referências são iguais nas duas línguas; o botão da ligação aparece como “Ver artigo” / “View article” (ou “Ver livro”). Os números no
        topo da secção são calculados automaticamente.
      </p>
      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Artigos e datasets</span>
          <strong>{visible.filter((p) => p.kind === "article").length}</strong>
        </div>
        <div className="bo-kpi">
          <span>Livros e capítulos</span>
          <strong>{visible.filter((p) => p.kind === "book").length}</strong>
        </div>
        <div className="bo-kpi">
          <span>Período de publicação</span>
          <strong>{years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—"}</strong>
        </div>
      </div>
      <div className="bo-filters">
        <Link className={`bo-btn-sm${kind === "article" ? " on" : ""}`} href="/backoffice/site/producao">
          Artigos e datasets
        </Link>
        <Link className={`bo-btn-sm${kind === "book" ? " on" : ""}`} href="/backoffice/site/producao?tipo=livros">
          Livros e capítulos
        </Link>
        <form action="/backoffice/site/producao" className="bo-search">
          {kind === "book" && <input name="tipo" type="hidden" value="livros" />}
          <input aria-label="Procurar" defaultValue={q} name="q" placeholder="Procurar autor, título, ano…" type="search" />
          <button className="bo-btn-sm" type="submit">
            Procurar
          </button>
          {q && <Link href={base}>limpar</Link>}
        </form>
        <Link className="btn btn-az" href={`/backoffice/site/producao/novo${kind === "book" ? "?tipo=livros" : ""}`}>
          {kind === "book" ? "Adicionar livro" : "Adicionar artigo"}
        </Link>
      </div>
      {q && (
        <p className="bo-muted" style={{ marginBottom: 12 }}>
          {list.length} resultado{list.length === 1 ? "" : "s"} para “{q}”. Para mudar a ordem, limpe a pesquisa.
        </p>
      )}
      {[...byYear.entries()].map(([year, items]) => (
        <div className="bo-section" key={year}>
          <h2 className="bo-h2">
            {year} <small className="bo-muted">({items.length})</small>
          </h2>
          {(() => {
            const content = (p: (typeof items)[number]) => (
              <>
                {p.cover && <img alt="" className="bo-cover" src={p.cover} />}
                <div>
                  <Link className="bo-cite" href={`/backoffice/site/producao/${p.id}`}>
                    {p.citation}
                  </Link>
                  <small>
                    {p.url ? "com ligação" : "sem ligação"}
                    {!p.active && " · oculta"}
                  </small>
                </div>
              </>
            );
            // Com pesquisa, a lista está filtrada: a ordem só se muda com a lista completa.
            return q ? (
              <ul className="bo-list">
                {items.map((p) => (
                  <li key={p.id} className={p.active ? undefined : "off"}>
                    {content(p)}
                    <div className="bo-order">
                      <EditLink href={`/backoffice/site/producao/${p.id}`} label={p.citation.slice(0, 60)} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Sortable
                className="bo-list"
                onReorder={reorderPublications.bind(null, kind, year)}
                items={items.map((p) => ({
                  id: p.id,
                  label: p.citation.slice(0, 60),
                  className: p.active ? undefined : "off",
                  content: content(p),
                  extra: <EditLink href={`/backoffice/site/producao/${p.id}`} label={p.citation.slice(0, 60)} />,
                }))}
              />
            );
          })()}
        </div>
      ))}
      {!list.length && <p className="bo-muted">Nada encontrado.</p>}
    </>
  );
}
