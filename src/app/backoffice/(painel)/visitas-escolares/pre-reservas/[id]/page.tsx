import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolPrebookings } from "@/lib/db/schema";
import { dateLong, dateTime } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { prebookingLink } from "@/lib/school-prebookings";
import { cancelSchoolPrebooking, resendSchoolPrebooking, savePrebookingNotes } from "@/lib/backoffice/school-visit-actions";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Pré-reserva" };

const STATUS: Record<string, string> = {
  enviada: "À espera do formulário da escola",
  preenchida: "Formulário enviado pela escola · à espera do pagamento",
  confirmada: "Reserva confirmada (pagamento recebido)",
  marcada: "Marcada",
  cancelada: "Cancelada",
};

/** Uma pré-reserva (de escola ou de grupo): dados, ações e notas internas. */
export default async function PreReservaPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerm("visitas");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = getDb();
  const [p] = await db.select().from(schoolPrebookings).where(eq(schoolPrebookings.id, id));
  if (!p) notFound();
  const group = p.kind === "grupo";
  const today = lisbonToday().date;
  const open = (p.status === "enviada" || p.status === "marcada") && p.visitDate > today;

  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/visitas-escolares">← Visitas escolares</Link>
      </p>
      <h1 className="bo-h1">{group ? "Pré-reserva de grupo" : "Pré-reserva de escola"}</h1>
      <p className="bo-sub">
        {dateLong(p.visitDate)} · {STATUS[p.status] ?? p.status}
      </p>

      <div className="bo-section" style={{ maxWidth: 760 }}>
        <dl className="bo-dl">
          {!group && p.schoolName && (
            <>
              <dt>Escola</dt>
              <dd>{p.schoolName}</dd>
            </>
          )}
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${p.email}`}>{p.email}</a>
          </dd>
          <dt>Telefone</dt>
          <dd>
            <a href={`tel:${p.phone.replace(/\s/g, "")}`}>{p.phone}</a>
          </dd>
          <dt>{group ? "Pessoas" : "Alunos"}</dt>
          <dd>{p.students}</dd>
          {!group && (
            <>
              <dt>Atividade</dt>
              <dd>{p.activity}</dd>
              <dt>Email à escola</dt>
              <dd>{p.sentAt ? `Enviado ${dateTime(p.sentAt)} (${p.locale.toUpperCase()})` : "Não enviado"}</dd>
            </>
          )}
          <dt>Criada</dt>
          <dd>
            {dateTime(p.createdAt)}
            {p.createdBy ? ` por ${p.createdBy}` : ""}
          </dd>
        </dl>
        {p.visitId && (
          <p style={{ marginTop: 12 }}>
            <Link href={`/backoffice/visitas-escolares/${p.visitId}`}>Ver o pedido enviado pela escola →</Link>
          </p>
        )}
        {open && (
          <div className="bo-row-actions" style={{ marginTop: 16 }}>
            {!group && p.status === "enviada" && (
              <>
                <a className="bo-btn-sm" href={prebookingLink(p)} rel="noopener" target="_blank">
                  Abrir link do formulário
                </a>
                <form action={resendSchoolPrebooking.bind(null, p.id)}>
                  <button className="bo-btn-sm" type="submit">
                    Reenviar email
                  </button>
                </form>
              </>
            )}
            <form action={cancelSchoolPrebooking.bind(null, p.id)}>
              <ConfirmButton
                message={group ? "Cancelar esta pré-reserva de grupo?" : "Cancelar esta pré-reserva? O link do email deixa de preencher o formulário."}
              >
                Cancelar pré-reserva
              </ConfirmButton>
            </form>
          </div>
        )}
      </div>

      <div className="bo-section" style={{ maxWidth: 760 }}>
        <h2 className="bo-h2">Notas internas</h2>
        {p.visitId ? (
          <>
            {p.notes && <p style={{ whiteSpace: "pre-wrap" }}>{p.notes}</p>}
            <p className="bo-muted">
              A escola já enviou o formulário: as notas estão no <Link href={`/backoffice/visitas-escolares/${p.visitId}`}>pedido de visita</Link>.
            </p>
          </>
        ) : (
          <form action={savePrebookingNotes.bind(null, p.id)} className="bo-form">
            <label>
              Notas internas (não são enviadas à escola)
              <textarea defaultValue={p.notes ?? ""} maxLength={2000} name="notes" rows={5} />
            </label>
            <div className="bo-row-actions">
              <button className="btn btn-az" type="submit">
                Guardar notas
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
