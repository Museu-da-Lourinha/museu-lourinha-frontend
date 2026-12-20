import Link from "next/link";
import { asc } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { museumStaff } from "@/lib/db/schema";
import { reorderStaff } from "@/lib/backoffice/staff-actions";
import { Sortable } from "@/components/backoffice/Sortable";
import { initialsOf } from "@/lib/site/initials";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Colaboradores do Museu" };

export default async function ColaboradoresPage() {
  await requirePerm("site.colaboradores");
  const list = await getDb().select().from(museumStaff).orderBy(asc(museumStaff.sort), asc(museumStaff.name));
  return (
    <>
      <h1 className="bo-h1">Colaboradores do Museu</h1>
      <p className="bo-sub">
        Secção “Colaboradores do GEAL – Museu da Lourinhã” da página{" "}
        <a href="/pt/museu#equipa" rel="noreferrer" target="_blank">
          Museu ↗
        </a>
        . A ordem aqui é a ordem no site: arraste pela pega ⋮⋮ para mudar.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/colaboradores/novo">
          Adicionar
        </Link>
      </p>
      <div className="bo-section">
        {list.length ? (
          <Sortable
            className="bo-people"
            onReorder={reorderStaff}
            items={list.map((m) => ({
              id: m.id,
              label: m.name,
              className: m.active ? undefined : "off",
              extra: <EditLink href={`/backoffice/site/colaboradores/${m.id}`} label={m.name} />,
              content: (
                <>
                  <span className="bo-ini" aria-hidden="true">
                    {m.initials || initialsOf(m.name)}
                  </span>
                  <div>
                    <Link href={`/backoffice/site/colaboradores/${m.id}`}>{m.name}</Link>
                    <small>
                      {m.rolePt}
                      {!m.active && " · oculto"}
                    </small>
                  </div>
                </>
              ),
            }))}
          />
        ) : (
          <p className="bo-muted">Ainda não há colaboradores.</p>
        )}
      </div>
    </>
  );
}
