import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, prebookingNotes, schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { dateTime } from "@/lib/backoffice/format";
import { STATUS_LABEL, visitRows } from "@/lib/school-visits";
import { deleteSchoolVisit, setSchoolVisitPaid } from "@/lib/backoffice/school-visit-actions";
import { PrebookingNotes } from "@/components/backoffice/PrebookingNotes";
import { SchoolVisitForm } from "@/components/backoffice/SchoolVisitForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";
import { SchoolVisitConfirmDialog } from "@/components/backoffice/SchoolVisitConfirmDialog";
import { confirmationDraft } from "@/lib/school-visit-confirmation";

export const metadata = { title: "Pedido de visita escolar" };

type Props = { params: Promise<{ id: string }> };

export default async function SchoolVisitPage({ params }: Props) {
  const staff = await requirePerm("visitas");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [v] = await getDb().select().from(schoolVisits).where(eq(schoolVisits.id, id));
  if (!v) notFound();
  const [sent] = await getDb()
    .select({ at: auditLog.createdAt, details: auditLog.details })
    .from(auditLog)
    .where(and(eq(auditLog.action, "school-visit-confirmation-sent"), sql`${auditLog.details}->>'id' = ${v.id}`))
    .orderBy(desc(auditLog.createdAt))
    .limit(1);
  // Pré-reserva que deu origem a este pedido (se houver), com as notas internas.
  const [pre] = await getDb().select().from(schoolPrebookings).where(eq(schoolPrebookings.visitId, v.id)).limit(1);
  const notes = pre
    ? await getDb().select().from(prebookingNotes).where(eq(prebookingNotes.prebookingId, pre.id)).orderBy(desc(prebookingNotes.createdAt))
    : [];
  const draft = confirmationDraft(v, staff.name);
  const sentBy = (sent?.details as { by?: string } | null)?.by;
  const canConfirm = v.status === "pendente" || v.status === "confirmada";

  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/visitas-escolares">← Visitas escolares</Link>
      </p>
      <h1 className="bo-h1">{v.schoolName}</h1>
      <p className="bo-sub">
        {STATUS_LABEL[v.status]}
        {v.paidAt ? " · paga" : ""} · pedido recebido a {dateTime(v.createdAt)}
        {v.locale === "en" ? " · feito no site em inglês" : ""}
      </p>

      <div className="bo-grid2">
        <section className="bo-section">
          <h2 className="bo-h2">Pedido</h2>
          <dl className="bo-dl">
            {visitRows(v).map(([k, val]) => (
              <div key={k} style={{ display: "contents" }}>
                <dt>{k}</dt>
                <dd>
                  {k === "Email" ? (
                    <a href={`mailto:${val}?subject=${encodeURIComponent(`Visita ao Museu da Lourinhã (${v.visitDate})`)}`}>{val}</a>
                  ) : k === "Telemóvel" || k === "Contacto da escola" ? (
                    <a href={`tel:${val.replace(/\s/g, "")}`}>{val}</a>
                  ) : (
                    val
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="bo-muted" style={{ marginTop: 14 }}>
            O professor aceitou a declaração de responsabilidade.
          </p>
        </section>
        <section className="bo-section">
          <h2 className="bo-h2">Gestão</h2>
          {canConfirm && (
            <SchoolVisitConfirmDialog
              visitId={v.id}
              to={v.email}
              subject={draft.subject}
              body={draft.body}
              pending={v.status === "pendente"}
              lastSent={sent ? `${dateTime(sent.at)}${sentBy ? ` por ${sentBy}` : ""}` : null}
            />
          )}
          <div className="bo-paybox">
            <h3>Pagamento</h3>
            {v.paidAt ? (
              <>
                <p>
                  <span className="bo-badge ok">Pago</span> Registado a {dateTime(v.paidAt)}
                  {v.paidBy ? ` por ${v.paidBy}` : ""}.{pre ? " A pré-reserva está como reserva confirmada." : ""}
                </p>
                <form action={setSchoolVisitPaid.bind(null, v.id, false)}>
                  <ConfirmButton message="Anular o registo do pagamento? O pedido volta a ficar por pagar.">Anular registo de pagamento</ConfirmButton>
                </form>
              </>
            ) : (
              <>
                <p className="bo-muted">
                  Ainda não está registado nenhum pagamento. Quando a escola pagar, registe aqui: o pedido fica confirmado
                  {pre ? " e a pré-reserva passa a reserva confirmada" : ""}.
                </p>
                <form action={setSchoolVisitPaid.bind(null, v.id, true)}>
                  <button className="btn btn-az" type="submit">
                    Registar pagamento recebido
                  </button>
                </form>
              </>
            )}
          </div>
          <SchoolVisitForm visit={v} />
        </section>
      </div>

      {pre && (
        <section className="bo-section" style={{ maxWidth: 760 }}>
          <h2 className="bo-h2">Notas da pré-reserva</h2>
          <p className="bo-muted" style={{ marginBottom: 12 }}>
            Este pedido veio de uma <Link href={`/backoffice/visitas-escolares/pre-reservas/${pre.id}`}>pré-reserva</Link> feita a{" "}
            {dateTime(pre.createdAt)}.
          </p>
          <PrebookingNotes id={pre.id} notes={notes.map((n) => ({ id: n.id, body: n.body, author: n.authorName, when: dateTime(n.createdAt) }))} />
        </section>
      )}

      {staff.can("extra.apagar") && (
        <form action={deleteSchoolVisit.bind(null, v.id)} style={{ marginTop: 20 }}>
          <ConfirmButton message="Apagar este pedido? Não é possível desfazer.">Apagar pedido</ConfirmButton>
        </form>
      )}
    </>
  );
}
