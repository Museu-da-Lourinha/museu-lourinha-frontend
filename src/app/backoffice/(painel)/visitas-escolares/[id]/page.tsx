import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, schoolVisits } from "@/lib/db/schema";
import { dateTime } from "@/lib/backoffice/format";
import { STATUS_LABEL, visitRows } from "@/lib/school-visits";
import { deleteSchoolVisit } from "@/lib/backoffice/school-visit-actions";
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
        {STATUS_LABEL[v.status]} · pedido recebido a {dateTime(v.createdAt)}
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
          <SchoolVisitForm visit={v} />
        </section>
      </div>

      {staff.can("extra.apagar") && (
        <form action={deleteSchoolVisit.bind(null, v.id)} style={{ marginTop: 20 }}>
          <ConfirmButton message="Apagar este pedido? Não é possível desfazer.">Apagar pedido</ConfirmButton>
        </form>
      )}
    </>
  );
}
