import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { navFor } from "@/lib/backoffice/nav";
import { sessionOccupancy } from "@/lib/backoffice/queries";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { dateLong } from "@/lib/backoffice/format";
import { pendingSchoolVisits } from "@/lib/school-visits";

export const metadata = { title: "Início" };

/** Página inicial do backoffice: resumo do dia e atalhos para cada tema. */
export default async function InicioPage() {
  const staff = await requireStaff();
  const today = lisbonToday().date;
  const [sessions, schoolPending] = await Promise.all([sessionOccupancy(today, today), pendingSchoolVisits()]);
  const visitors = sessions.reduce((n, s) => n + s.paidSeats, 0);
  const entered = sessions.reduce((n, s) => n + s.ticketsUsed, 0);

  return (
    <>
      <h1 className="bo-h1">Olá, {staff.name.split(" ")[0]}</h1>
      <p className="bo-sub">{dateLong(today)}</p>

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Visitantes com bilhete hoje</span>
          <strong>{visitors}</strong>
        </div>
        <div className="bo-kpi">
          <span>Entradas registadas</span>
          <strong>{entered}</strong>
        </div>
        <div className="bo-kpi">
          <span>Sessões com reservas</span>
          <strong>{sessions.length}</strong>
        </div>
        <Link className="bo-kpi" href="/backoffice/visitas-escolares">
          <span>Visitas escolares por tratar</span>
          <strong>{schoolPending}</strong>
        </Link>
      </div>

      <div className="bo-home-groups">
        {navFor(staff.isAdmin).map((g) => (
          <div key={g.key} className="bo-section">
            <h2 className="bo-h2">{g.label}</h2>
            <ul className="bo-home-links">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href}>
                    {i.label} <span aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
