import Link from "next/link";
import { desc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolPrebookings } from "@/lib/db/schema";
import { dateLong, dateTime } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { ACTIVITIES } from "@/lib/school-visits";
import { PREBOOKING_STATUS_LABEL, prebookingLink } from "@/lib/school-prebookings";
import { cancelSchoolPrebooking, resendSchoolPrebooking } from "@/lib/backoffice/school-visit-actions";
import { SchoolPrebookingForm } from "@/components/backoffice/SchoolPrebookingForm";
import { mailConfigured } from "@/lib/bilheteira/email/send";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Pré-reservas · Visitas escolares" };

const TONE = { enviada: "warn", preenchida: "ok", cancelada: "mute" } as const;

/** Pré-reservas de visitas escolares: a equipa regista o essencial e a escola completa o formulário. */
export default async function PreReservasPage() {
  await requireStaff();
  const today = lisbonToday().date;
  const [y, m, d] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const rows = await getDb().select().from(schoolPrebookings).orderBy(desc(schoolPrebookings.createdAt)).limit(300);

  return (
    <>
      <h1 className="bo-h1">Pré-reservas</h1>
      <p className="bo-sub">
        Registe uma pré-reserva (por exemplo, depois de um telefonema) e a escola recebe por email o link para completar o pedido de visita.
      </p>

      {!mailConfigured() && process.env.VERCEL_ENV === "production" && (
        <p className="bo-msg bad" role="alert">
          O envio de emails do site ainda não está configurado: as pré-reservas ficam guardadas, mas o email não segue. Use &quot;Abrir link&quot; e envie o
          endereço à escola.
        </p>
      )}
      <div className="bo-section">
        <h2 className="bo-h2">Nova pré-reserva</h2>
        <SchoolPrebookingForm activities={ACTIVITIES} minDate={tomorrow} />
      </div>

      <div className="bo-section bo-scroll">
        <h2 className="bo-h2">Enviadas</h2>
        <table className="bo-table">
          <thead>
            <tr>
              <th>Data da visita</th>
              <th>Atividade</th>
              <th className="num">Alunos</th>
              <th>Contactos</th>
              <th>Estado</th>
              <th>Criada</th>
              <th className="bo-act">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const open = p.status === "enviada";
              const expired = open && p.visitDate <= today;
              return (
                <tr key={p.id}>
                  <td>{dateLong(p.visitDate)}</td>
                  <td style={{ maxWidth: 280 }}>{p.activity}</td>
                  <td className="num">{p.students}</td>
                  <td>
                    {p.email}
                    <div className="bo-muted">
                      {p.phone} · {p.locale.toUpperCase()}
                    </div>
                  </td>
                  <td>
                    <span className={`bo-badge ${expired ? "mute" : TONE[p.status]}`}>{expired ? "Expirada (data passou)" : PREBOOKING_STATUS_LABEL[p.status]}</span>
                    {p.status === "preenchida" && p.visitId && (
                      <div>
                        <Link href={`/backoffice/visitas-escolares/${p.visitId}`}>Ver pedido</Link>
                      </div>
                    )}
                  </td>
                  <td className="bo-muted">
                    {dateTime(p.createdAt)}
                    <div>{p.sentAt ? `email ${dateTime(p.sentAt)}` : "email não enviado"}</div>
                    {p.createdBy && <div>{p.createdBy}</div>}
                  </td>
                  <td className="bo-act">
                    {open && !expired && (
                      <div className="bo-row-actions" style={{ whiteSpace: "nowrap" }}>
                        <a className="bo-btn-sm" href={prebookingLink(p)} rel="noopener" target="_blank">
                          Abrir link
                        </a>
                        <form action={resendSchoolPrebooking.bind(null, p.id)}>
                          <button className="bo-btn-sm" type="submit">
                            Reenviar
                          </button>
                        </form>
                        <form action={cancelSchoolPrebooking.bind(null, p.id)}>
                          <ConfirmButton message="Cancelar esta pré-reserva? O link do email deixa de preencher o formulário.">Cancelar</ConfirmButton>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td className="bo-muted" colSpan={7}>
                  Ainda não há pré-reservas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
