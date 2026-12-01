import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { museumStaff } from "@/lib/db/schema";
import { moveStaff } from "@/lib/backoffice/staff-actions";
import { initialsOf } from "@/lib/site/initials";

export const metadata = { title: "Colaboradores do Museu" };

export default async function ColaboradoresPage() {
  await requireAdmin();
  const list = await getDb().select().from(museumStaff).orderBy(asc(museumStaff.sort), asc(museumStaff.name));
  return (
    <>
      <h1 className="bo-h1">Colaboradores do Museu</h1>
      <p className="bo-sub">
        Secção “Colaboradores do GEAL – Museu da Lourinhã” da página{" "}
        <a href="/pt/museu#equipa" rel="noreferrer" target="_blank">
          Museu ↗
        </a>
        . A ordem aqui é a ordem no site.
      </p>
      <p style={{ marginBottom: 16 }}>
        <Link className="btn btn-az" href="/backoffice/site/colaboradores/novo">
          Adicionar pessoa
        </Link>
      </p>
      <div className="bo-section">
        <ul className="bo-people">
          {list.map((m, i) => (
            <li key={m.id} className={m.active ? undefined : "off"}>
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
              <div className="bo-order">
                <form action={moveStaff.bind(null, m.id, -1)}>
                  <button aria-label={`Subir ${m.name}`} className="bo-btn-sm" disabled={i === 0} type="submit">
                    ↑
                  </button>
                </form>
                <form action={moveStaff.bind(null, m.id, 1)}>
                  <button aria-label={`Descer ${m.name}`} className="bo-btn-sm" disabled={i === list.length - 1} type="submit">
                    ↓
                  </button>
                </form>
              </div>
            </li>
          ))}
          {!list.length && <li className="bo-muted">Ainda não há colaboradores.</li>}
        </ul>
      </div>
    </>
  );
}
