import Link from "next/link";
import { and, asc, desc, eq, gte, ilike, lt, or, type SQL } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolVisits } from "@/lib/db/schema";
import { dateLong, dateTime } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { STATUS_LABEL } from "@/lib/school-visits";
import { EditLink } from "@/components/backoffice/EditLink";

export const metadata = { title: "Visitas escolares" };

const TONE = { pendente: "warn", confirmada: "ok", recusada: "bad", cancelada: "mute" } as const;
const TABS = [
  ["pendentes", "Pendentes"],
  ["proximas", "Confirmadas (próximas)"],
  ["passadas", "Passadas"],
  ["todas", "Todas"],
] as const;

type Props = { searchParams: Promise<{ ver?: string; q?: string }> };

/** Pedidos de visita escolar recebidos pelo formulário da página Visitar. */
export default async function VisitasEscolaresPage({ searchParams }: Props) {
  await requireStaff();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.ver) ? sp.ver! : "pendentes";
  const q = (sp.q ?? "").trim();
  const today = lisbonToday().date;
  const db = getDb();

  const where: SQL[] = [];
  let order = [asc(schoolVisits.visitDate), asc(schoolVisits.arrival)];
  if (tab === "pendentes") where.push(eq(schoolVisits.status, "pendente"));
  if (tab === "proximas") where.push(eq(schoolVisits.status, "confirmada"), gte(schoolVisits.visitDate, today));
  if (tab === "passadas") {
    where.push(lt(schoolVisits.visitDate, today));
    order = [desc(schoolVisits.visitDate), asc(schoolVisits.arrival)];
  }
  if (tab === "todas") order = [desc(schoolVisits.createdAt)];
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(schoolVisits.schoolName, like), ilike(schoolVisits.teacher, like), ilike(schoolVisits.email, like), ilike(schoolVisits.nif, like))!);
  }
  const [rows, pend] = await Promise.all([
    db.select().from(schoolVisits).where(and(...where)).orderBy(...order).limit(300),
    db.select({ id: schoolVisits.id }).from(schoolVisits).where(eq(schoolVisits.status, "pendente")),
  ]);

  return (
    <>
      <h1 className="bo-h1">Visitas escolares</h1>
      <p className="bo-sub">Pedidos de marcação feitos no site (página Visitar). O Museu recebe também um email por cada pedido.</p>
      <div className="bo-filters">
        <nav className="bo-tabs" aria-label="Ver">
          {TABS.map(([k, l]) => (
            <Link key={k} href={`?ver=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`bo-btn-sm${tab === k ? " on" : ""}`} aria-current={tab === k ? "page" : undefined}>
              {l}
              {k === "pendentes" && pend.length > 0 ? ` (${pend.length})` : ""}
            </Link>
          ))}
        </nav>
        <form className="bo-search">
          <input type="hidden" name="ver" value={tab} />
          <input aria-label="Pesquisar" defaultValue={q} name="q" placeholder="Escola, professor, email ou NIF" type="search" />
          <button className="bo-btn-sm" type="submit">
            Pesquisar
          </button>
        </form>
      </div>

      <div className="bo-section bo-scroll">
        <table className="bo-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Horário</th>
              <th>Escola</th>
              <th>Atividade</th>
              <th className="num">Alunos</th>
              <th>Professor</th>
              <th>Estado</th>
              <th>Recebido</th>
              <th className="bo-act">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v.id}>
                <td>
                  <Link href={`/backoffice/visitas-escolares/${v.id}`}>{dateLong(v.visitDate)}</Link>
                </td>
                <td>
                  {v.arrival}–{v.endTime}
                </td>
                <td>
                  {v.schoolName}
                  <div className="bo-muted">{v.schoolYear}</div>
                </td>
                <td style={{ maxWidth: 280 }}>{v.activity}</td>
                <td className="num">
                  {v.students}
                  <div className="bo-muted">+{v.companions}</div>
                </td>
                <td>
                  {v.teacher}
                  <div className="bo-muted">{v.mobile}</div>
                </td>
                <td>
                  <span className={`bo-badge ${TONE[v.status]}`}>{STATUS_LABEL[v.status]}</span>
                </td>
                <td className="bo-muted">{dateTime(v.createdAt)}</td>
                <td className="bo-act">
                  <EditLink href={`/backoffice/visitas-escolares/${v.id}`} label={`pedido de ${v.schoolName}`} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={9}>
                  {tab === "pendentes" && !q ? "Não há pedidos por tratar." : "Nenhum pedido encontrado."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
