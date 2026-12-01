import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolVisits } from "@/lib/db/schema";
import { dateTime } from "@/lib/backoffice/format";
import { STATUS_LABEL, visitRows } from "@/lib/school-visits";
import { deleteSchoolVisit } from "@/lib/backoffice/school-visit-actions";
import { SchoolVisitForm } from "@/components/backoffice/SchoolVisitForm";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Pedido de visita escolar" };

type Props = { params: Promise<{ id: string }> };

export default async function SchoolVisitPage({ params }: Props) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [v] = await getDb().select().from(schoolVisits).where(eq(schoolVisits.id, id));
  if (!v) notFound();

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
          <SchoolVisitForm visit={v} />
        </section>
      </div>

      {staff.isAdmin && (
        <form action={deleteSchoolVisit.bind(null, v.id)} style={{ marginTop: 20 }}>
          <ConfirmButton message="Apagar este pedido? Não é possível desfazer.">Apagar pedido</ConfirmButton>
        </form>
      )}
    </>
  );
}
