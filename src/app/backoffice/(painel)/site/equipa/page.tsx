/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { asc } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { reorderTeam } from "@/lib/backoffice/team-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Equipa de investigação" };

export default async function EquipaPage() {
  await requirePerm("site.equipa");
  const list = await getDb().select().from(teamMembers).orderBy(asc(teamMembers.sort), asc(teamMembers.namePt));
  return (
    <>
      <h1 className="bo-h1">Equipa de investigação</h1>
      <p className="bo-sub">
        Página <a href="/pt/investigacao-cientifica#equipa-de-investigacao" rel="noreferrer" target="_blank">Investigação Científica ↗</a>. A
        ordem aqui é a ordem no site: arraste pela pega ⋮⋮ para mudar.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/equipa/novo">
          Adicionar
        </Link>
      </p>
      <div className="bo-section">
        <Sortable
          className="bo-people"
          onReorder={reorderTeam}
          items={list.map((m) => ({
            id: m.id,
            label: m.namePt,
            className: m.active ? undefined : "off",
            extra: <EditLink href={`/backoffice/site/equipa/${m.id}`} label={m.namePt} />,
            content: (
              <>
                <img alt="" src={m.photo ?? "/img/ic-pegada-azulao.png"} style={{ objectPosition: m.photoPosition ?? undefined }} />
                <div>
                  <Link href={`/backoffice/site/equipa/${m.id}`}>{m.namePt}</Link>
                  <small>
                    {m.rolePt}
                    {!m.active && " · oculto"}
                  </small>
                </div>
              </>
            ),
          }))}
        />
      </div>
    </>
  );
}
