import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { researchProjects } from "@/lib/db/schema";
import { PROJECT_ORDER } from "@/lib/site/research";
import { moveProject, setProjectStatus } from "@/lib/backoffice/research-actions";

export const metadata = { title: "Projetos de investigação" };

const GROUPS = [
  ["ongoing", "Projetos a decorrer"],
  ["past", "Projetos passados"],
] as const;

export default async function ProjetosPage() {
  await requireAdmin();
  const all = await getDb().select().from(researchProjects).orderBy(...PROJECT_ORDER);
  return (
    <>
      <h1 className="bo-h1">Projetos de investigação</h1>
      <p className="bo-sub">
        Página <a href="/pt/investigacao-cientifica#projectos-de-investigacao" rel="noreferrer" target="_blank">Investigação Científica ↗</a>. A
        ordem aqui é a ordem no site. Quando um projeto termina, carregue em “→ Passados”: passa para o topo dos projetos passados.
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
            <ul className="bo-list">
              {list.map((p, i) => (
                <li key={p.id} className={p.active ? undefined : "off"}>
                  <div>
                    <Link href={`/backoffice/site/projetos/${p.id}`}>{p.titlePt}</Link>
                    <small>
                      {[p.periodPt, p.fundingPt].filter(Boolean).join(" · ")}
                      {!p.titleEn && " · sem inglês"}
                      {!p.active && " · oculto"}
                    </small>
                  </div>
                  <div className="bo-order">
                    <form action={setProjectStatus.bind(null, p.id, status === "ongoing" ? "past" : "ongoing")}>
                      <button className="bo-btn-sm" title={status === "ongoing" ? "Terminou: passa para o topo dos projetos passados" : "Volta para os projetos a decorrer"} type="submit">
                        {status === "ongoing" ? "→ Passados" : "→ A decorrer"}
                      </button>
                    </form>
                    <form action={moveProject.bind(null, p.id, -1)}>
                      <button aria-label={`Subir ${p.titlePt}`} className="bo-btn-sm" disabled={i === 0} type="submit">
                        ↑
                      </button>
                    </form>
                    <form action={moveProject.bind(null, p.id, 1)}>
                      <button aria-label={`Descer ${p.titlePt}`} className="bo-btn-sm" disabled={i === list.length - 1} type="submit">
                        ↓
                      </button>
                    </form>
                  </div>
                </li>
              ))}
              {!list.length && <li className="bo-muted">Nenhum. No site, este grupo não aparece.</li>}
            </ul>
          </div>
        );
      })}
    </>
  );
}
