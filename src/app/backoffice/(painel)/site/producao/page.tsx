/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { desc, asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { publications } from "@/lib/db/schema";
import { movePublication } from "@/lib/backoffice/research-actions";

export const metadata = { title: "Produção científica" };

type SP = Promise<{ tipo?: string; q?: string }>;

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function ProducaoPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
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
  // Ordem dentro do ano conta-se no grupo completo (não no filtrado).
  const posInYear = (p: (typeof all)[number]) => {
    const g = ofKind.filter((x) => x.year === p.year);
    return [g.indexOf(p), g.length] as const;
  };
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
          {list.length} resultado{list.length === 1 ? "" : "s"} para “{q}”.
        </p>
      )}
      {[...byYear.entries()].map(([year, items]) => (
        <div className="bo-section" key={year}>
          <h2 className="bo-h2">
            {year} <small className="bo-muted">({items.length})</small>
          </h2>
          <ul className="bo-list">
            {items.map((p) => {
              const [i, n] = posInYear(p);
              return (
                <li key={p.id} className={p.active ? undefined : "off"}>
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
                  <div className="bo-order">
                    <form action={movePublication.bind(null, p.id, -1)}>
                      <button aria-label="Subir" className="bo-btn-sm" disabled={i === 0} type="submit">
                        ↑
                      </button>
                    </form>
                    <form action={movePublication.bind(null, p.id, 1)}>
                      <button aria-label="Descer" className="bo-btn-sm" disabled={i === n - 1} type="submit">
                        ↓
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {!list.length && <p className="bo-muted">Nada encontrado.</p>}
    </>
  );
}
