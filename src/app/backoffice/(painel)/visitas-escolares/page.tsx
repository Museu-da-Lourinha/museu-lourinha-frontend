import Link from "next/link";
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, type SQL } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolPrebookings, schoolVisits, type SchoolPrebooking, type SchoolVisit } from "@/lib/db/schema";
import { dateLong, dateTime } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { ACTIVITIES, STATUS_LABEL } from "@/lib/school-visits";
import { mailConfigured } from "@/lib/bilheteira/email/send";
import { EditLink } from "@/components/backoffice/EditLink";
import { CalendarDialog } from "@/components/backoffice/CalendarDialog";

export const metadata = { title: "Gestão de Reservas" };

const TONE = { pendente: "warn", confirmada: "ok", recusada: "bad", cancelada: "mute" } as const;
const TABS = [
  ["pendentes", "Pendentes"],
  ["proximas", "Confirmadas e grupos (próximas)"],
  ["passadas", "Passadas"],
  ["todas", "Todas"],
] as const;

type Props = { searchParams: Promise<{ ver?: string; q?: string }> };
type Row = { kind: "visit"; v: SchoolVisit } | { kind: "pre"; p: SchoolPrebooking };

/**
 * Pedidos de visita escolar recebidos pelo formulário da página Visitar, mais as
 * pré-reservas feitas pela equipa (estado "Pré-reserva" até a escola enviar o formulário;
 * depois a linha passa a ser o pedido, que fica ligado à pré-reserva).
 */
export default async function VisitasEscolaresPage({ searchParams }: Props) {
  await requirePerm("visitas");
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.ver) ? sp.ver! : "pendentes";
  const q = (sp.q ?? "").trim();
  const today = lisbonToday().date;
  const [y, m, d] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const db = getDb();
  const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;

  const where: SQL[] = [];
  let order = [asc(schoolVisits.visitDate), asc(schoolVisits.arrival)];
  if (tab === "pendentes") where.push(eq(schoolVisits.status, "pendente"));
  if (tab === "proximas") where.push(eq(schoolVisits.status, "confirmada"), gte(schoolVisits.visitDate, today));
  if (tab === "passadas") {
    where.push(lt(schoolVisits.visitDate, today));
    order = [desc(schoolVisits.visitDate), asc(schoolVisits.arrival)];
  }
  if (tab === "todas") order = [desc(schoolVisits.createdAt)];
  if (like) where.push(or(ilike(schoolVisits.schoolName, like), ilike(schoolVisits.teacher, like), ilike(schoolVisits.email, like), ilike(schoolVisits.nif, like))!);

  // Pré-reservas de escola por preencher em "Pendentes"; as de grupo (marcadas) em "Próximas" e
  // "Passadas"; em "Todas" também as canceladas (as preenchidas já são pedidos).
  const preWhere: SQL[] = [];
  if (tab === "pendentes") preWhere.push(eq(schoolPrebookings.status, "enviada"));
  if (tab === "proximas") preWhere.push(eq(schoolPrebookings.status, "marcada"), gte(schoolPrebookings.visitDate, today));
  if (tab === "passadas") preWhere.push(eq(schoolPrebookings.status, "marcada"), lt(schoolPrebookings.visitDate, today));
  if (tab === "todas") preWhere.push(inArray(schoolPrebookings.status, ["enviada", "marcada", "cancelada"]));
  if (like) preWhere.push(or(ilike(schoolPrebookings.email, like), ilike(schoolPrebookings.phone, like))!);
  const showPre = true;

  const [visits, pres, pend, preCount] = await Promise.all([
    db.select().from(schoolVisits).where(and(...where)).orderBy(...order).limit(300),
    showPre ? db.select().from(schoolPrebookings).where(and(...preWhere)).limit(300) : Promise.resolve([] as SchoolPrebooking[]),
    db.select({ id: schoolVisits.id }).from(schoolVisits).where(eq(schoolVisits.status, "pendente")),
    db.select({ id: schoolPrebookings.id }).from(schoolPrebookings).where(eq(schoolPrebookings.status, "enviada")),
  ]);

  const rows: Row[] = [...visits.map((v) => ({ kind: "visit" as const, v })), ...pres.map((p) => ({ kind: "pre" as const, p }))];
  if (tab === "todas") rows.sort((a, b) => +(b.kind === "visit" ? b.v.createdAt : b.p.createdAt) - +(a.kind === "visit" ? a.v.createdAt : a.p.createdAt));
  else if (tab === "passadas")
    rows.sort((a, b) => (b.kind === "visit" ? b.v.visitDate : b.p.visitDate).localeCompare(a.kind === "visit" ? a.v.visitDate : a.p.visitDate));
  else rows.sort((a, b) => (a.kind === "visit" ? a.v.visitDate : a.p.visitDate).localeCompare(b.kind === "visit" ? b.v.visitDate : b.p.visitDate));

  const mailOff = !mailConfigured() && process.env.VERCEL_ENV === "production";
  const pendingTotal = pend.length + preCount.length;

  return (
    <>
      <div className="bo-title-row">
        <div>
          <h1 className="bo-h1">Gestão de Reservas</h1>
          <p className="bo-sub">
            Pedidos de marcação feitos no site (página Visitar) e pré-reservas feitas pela equipa. O Museu recebe também um email por cada pedido.
          </p>
        </div>
        <CalendarDialog activities={ACTIVITIES} minDate={tomorrow} />
      </div>
      {mailOff && (
        <p className="bo-msg bad" role="alert">
          O envio de emails do site ainda não está configurado: as pré-reservas ficam guardadas, mas o email não segue. Use &quot;Abrir link&quot; e envie o
          endereço à escola.
        </p>
      )}
      <div className="bo-filters">
        <nav className="bo-tabs" aria-label="Ver">
          {TABS.map(([k, l]) => (
            <Link key={k} href={`?ver=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`bo-btn-sm${tab === k ? " on" : ""}`} aria-current={tab === k ? "page" : undefined}>
              {l}
              {k === "pendentes" && pendingTotal > 0 ? ` (${pendingTotal})` : ""}
            </Link>
          ))}
        </nav>
        <form className="bo-search">
          <input type="hidden" name="ver" value={tab} />
          <input aria-label="Pesquisar" defaultValue={q} name="q" placeholder="Escola, professor, email, telefone ou NIF" type="search" />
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
              <th>Escola / Grupo</th>
              <th>Atividade</th>
              <th className="num">Alunos</th>
              <th>Contacto</th>
              <th>Estado</th>
              <th>Recebido</th>
              <th className="bo-act">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (r.kind === "visit" ? <VisitRow key={r.v.id} v={r.v} /> : <PreRow key={r.p.id} p={r.p} today={today} />))}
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

function VisitRow({ v }: { v: SchoolVisit }) {
  return (
    <tr>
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
        {v.paidAt && <div className="bo-muted">Paga</div>}
      </td>
      <td className="bo-muted">{dateTime(v.createdAt)}</td>
      <td className="bo-act">
        <EditLink href={`/backoffice/visitas-escolares/${v.id}`} label={`pedido de ${v.schoolName}`} />
      </td>
    </tr>
  );
}

/** Pré-reserva: de escola (à espera do formulário) ou de grupo (só os dados registados). */
function PreRow({ p, today }: { p: SchoolPrebooking; today: string }) {
  const group = p.kind === "grupo";
  const open = p.status === "enviada" || p.status === "marcada";
  const expired = p.status === "enviada" && p.visitDate <= today;
  const href = `/backoffice/visitas-escolares/pre-reservas/${p.id}`;
  return (
    <tr>
      <td>
        <Link href={href}>{dateLong(p.visitDate)}</Link>
      </td>
      <td className="bo-muted">—</td>
      <td className="bo-muted">
        {group ? "Grupo (não escolar)" : p.schoolName ? <strong>{p.schoolName}</strong> : null}
        {!group && <div>À espera do formulário</div>}
        <div>
          {p.email}
          {!group && ` · ${p.locale.toUpperCase()}`}
        </div>
      </td>
      <td style={{ maxWidth: 280 }}>{p.activity ?? <span className="bo-muted">—</span>}</td>
      <td className="num">
        {p.students}
        {group && <div className="bo-muted">pessoas</div>}
      </td>
      <td>
        <span className="bo-muted" style={{ whiteSpace: "nowrap" }}>{p.phone}</span>
      </td>
      <td>
        <span className={`bo-badge ${open && !expired ? "info" : "mute"}`}>
          {p.status === "cancelada"
            ? "Pré-reserva cancelada"
            : expired
              ? "Pré-reserva (expirada)"
              : group
                ? "Pré-reserva de grupo"
                : "Pré-reserva"}
        </span>
      </td>
      <td className="bo-muted">
        {dateTime(p.createdAt)}
        {!group && <div>{p.sentAt ? `email ${dateTime(p.sentAt)}` : "email não enviado"}</div>}
      </td>
      <td className="bo-act">
        <EditLink href={href} label={`pré-reserva de ${p.email}`} />
      </td>
    </tr>
  );
}
