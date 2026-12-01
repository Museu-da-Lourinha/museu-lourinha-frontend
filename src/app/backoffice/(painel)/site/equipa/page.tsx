/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { moveTeamMember } from "@/lib/backoffice/team-actions";

export const metadata = { title: "Equipa de investigação" };

export default async function EquipaPage() {
  await requireAdmin();
  const list = await getDb().select().from(teamMembers).orderBy(asc(teamMembers.sort), asc(teamMembers.namePt));
  return (
    <>
      <h1 className="bo-h1">Equipa de investigação</h1>
      <p className="bo-sub">
        Página <a href="/pt/investigacao-cientifica#equipa-de-investigacao" rel="noreferrer" target="_blank">Investigação Científica ↗</a>. A
        ordem aqui é a ordem no site.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/equipa/novo">
          Adicionar pessoa
        </Link>
      </p>
      <div className="bo-section">
        <ul className="bo-people">
          {list.map((m, i) => (
            <li key={m.id} className={m.active ? undefined : "off"}>
              <img alt="" src={m.photo ?? "/img/ic-pegada-azulao.png"} style={{ objectPosition: m.photoPosition ?? undefined }} />
              <div>
                <Link href={`/backoffice/site/equipa/${m.id}`}>{m.namePt}</Link>
                <small>
                  {m.rolePt}
                  {!m.active && " · oculto"}
                </small>
              </div>
              <div className="bo-order">
                <form action={moveTeamMember.bind(null, m.id, -1)}>
                  <button aria-label={`Subir ${m.namePt}`} className="bo-btn-sm" disabled={i === 0} type="submit">
                    ↑
                  </button>
                </form>
                <form action={moveTeamMember.bind(null, m.id, 1)}>
                  <button aria-label={`Descer ${m.namePt}`} className="bo-btn-sm" disabled={i === list.length - 1} type="submit">
                    ↓
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
