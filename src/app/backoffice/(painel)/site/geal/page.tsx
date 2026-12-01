import Link from "next/link";
import { Pencil } from "lucide-react";
import { asc, desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { gealBodies, gealDocuments } from "@/lib/db/schema";
import { reorderBodies, reorderDocuments } from "@/lib/backoffice/geal-actions";
import { Sortable } from "@/components/backoffice/Sortable";

export const metadata = { title: "GEAL · Órgãos e documentos" };

export default async function GealAdminPage() {
  await requireAdmin();
  const db = getDb();
  const [bodies, docs] = await Promise.all([
    db.select().from(gealBodies).orderBy(asc(gealBodies.sort)),
    db.select().from(gealDocuments).orderBy(desc(gealDocuments.year), asc(gealDocuments.sort)),
  ]);
  const years = new Map<number, Map<string, typeof docs>>();
  for (const d of docs) {
    const g = years.get(d.year) ?? new Map<string, typeof docs>();
    g.set(d.groupPt, [...(g.get(d.groupPt) ?? []), d]);
    years.set(d.year, g);
  }

  return (
    <>
      <h1 className="bo-h1">GEAL · Órgãos e documentos</h1>
      <p className="bo-sub">
        Secção “Estatutos e Órgãos Sociais” da página{" "}
        <a href="/pt/geal#orgaos-sociais" rel="noreferrer" target="_blank">
          GEAL ↗
        </a>
        . Para mudar um órgão ou os seus membros, carregue no lápis. Os números do topo da secção (órgãos, documentos, anos) são calculados automaticamente.
      </p>

      <div className="bo-section">
        <h2 className="bo-h2" id="orgaos-sociais">
          Órgãos Sociais <small className="bo-muted">({bodies.length})</small>
        </h2>
        <p style={{ marginBottom: 14 }}>
          <Link className="btn btn-az" href="/backoffice/site/geal/orgaos/novo">
            Adicionar
          </Link>
        </p>
        <Sortable
          className="bo-list"
          onReorder={reorderBodies}
          items={bodies.map((b) => ({
            id: b.id,
            label: b.titlePt,
            className: b.active ? undefined : "off",
            content: (
              <div>
                <Link href={`/backoffice/site/geal/orgaos/${b.id}`}>{b.titlePt}</Link>
                <small>
                  {b.notePt ?? ""}
                  {!b.active && " · oculto"}
                </small>
                <small className="bo-members-preview">
                  {b.members.length ? b.members.map((m) => `${m.name} (${m.rolePt})`).join(" · ") : "Sem membros"}
                </small>
              </div>
            ),
            extra: (
              <Link className="bo-icon-btn" href={`/backoffice/site/geal/orgaos/${b.id}`} aria-label={`Editar ${b.titlePt} e os seus membros`} title="Editar">
                <Pencil aria-hidden="true" size={17} strokeWidth={2} />
              </Link>
            ),
          }))}
        />
      </div>

      <div className="bo-section">
        <h2 className="bo-h2" id="assembleia-geral">
          Assembleia Geral <small className="bo-muted">({docs.length} documentos)</small>
        </h2>
        <p style={{ marginBottom: 14 }}>
          <Link className="btn btn-az" href="/backoffice/site/geal/documentos/novo">
            Adicionar documento
          </Link>
        </p>
        {[...years.entries()].map(([year, groups]) => (
          <div key={year} className="bo-year">
            <h3 className="bo-h3">{year}</h3>
            {[...groups.entries()].map(([group, list]) => (
              <div key={group} className="bo-docgroup">
                <p className="bo-docgroup-title">{group}</p>
                <Sortable
                  className="bo-list"
                  onReorder={reorderDocuments.bind(null, year, group)}
                  items={list.map((d) => ({
                    id: d.id,
                    label: d.labelPt,
                    className: d.active ? undefined : "off",
                    extra: (
                      <Link className="bo-icon-btn" href={`/backoffice/site/geal/documentos/${d.id}`} aria-label={`Editar ${d.labelPt}`} title="Editar">
                        <Pencil aria-hidden="true" size={17} strokeWidth={2} />
                      </Link>
                    ),
                    content: (
                      <div>
                        <Link href={`/backoffice/site/geal/documentos/${d.id}`}>{d.labelPt}</Link>
                        <small>
                          <a href={d.file} rel="noreferrer" target="_blank">
                            Abrir PDF ↗
                          </a>
                          {!d.labelEn && " · sem inglês"}
                          {!d.active && " · oculto"}
                        </small>
                      </div>
                    ),
                  }))}
                />
              </div>
            ))}
          </div>
        ))}
        {!docs.length && <p className="bo-muted">Ainda não há documentos.</p>}
      </div>
    </>
  );
}
