import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { researchProjects } from "@/lib/db/schema";
import { PROJECT_ORDER } from "@/lib/site/research";
import { reorderProjects, setProjectStatus } from "@/lib/backoffice/research-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Projetos de investigação" };

const GROUPS = [
  ["ongoing", "Projetos a decorrer"],
  ["past", "Projetos passados"],
] as const;

export default async function ProjetosPage() {
  await requirePerm("site.projetos");
  const all = await getDb().select().from(researchProjects).orderBy(...PROJECT_ORDER);
  return (
    <>
      <h1 className="bo-h1">Projetos de investigação</h1>
      <p className="bo-sub">
        Página <a href="/pt/investigacao-cientifica#projectos-de-investigacao" rel="noreferrer" target="_blank">Investigação Científica ↗</a>. A
        ordem aqui é a ordem no site (arraste pela pega ⋮⋮). Quando um projeto termina, carregue em “→ Passados”: passa para o topo dos projetos passados.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/projetos/novo">
          Adicionar projeto
        </Link>
      </p>
      {GROUPS.map(([status, label]) => {
        const list = all.filter((p) => p.status === status);
        return (
          <div className="bo-section" key={status}>
            <h2 className="bo-h2">
              {label} <small className="bo-muted">({list.length})</small>
            </h2>
            {list.length ? (
              <Sortable
                className="bo-list"
                onReorder={reorderProjects.bind(null, status)}
                items={list.map((p) => ({
                  id: p.id,
                  label: p.titlePt,
                  className: p.active ? undefined : "off",
                  content: (
                    <div>
                      <Link href={`/backoffice/site/projetos/${p.id}`}>{p.titlePt}</Link>
                      <small>
                        {[p.periodPt, p.fundingPt].filter(Boolean).join(" · ")}
                        {!p.titleEn && " · sem inglês"}
                        {!p.active && " · oculto"}
                      </small>
                    </div>
                  ),
                  extra: (
                    <form action={setProjectStatus.bind(null, p.id, status === "ongoing" ? "past" : "ongoing")}>
                      <button className="bo-btn-sm" title={status === "ongoing" ? "Terminou: passa para o topo dos projetos passados" : "Volta para os projetos a decorrer"} type="submit">
                        {status === "ongoing" ? "→ Passados" : "→ A decorrer"}
                      </button>
                    </form>
                  ),
                  edit: <EditLink href={`/backoffice/site/projetos/${p.id}`} label={p.titlePt} />,
                }))}
              />
            ) : (
              <p className="bo-muted">Nenhum. No site, este grupo não aparece.</p>
            )}
          </div>
        );
      })}
    </>
  );
}
