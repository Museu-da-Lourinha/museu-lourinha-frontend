import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { dateLong } from "@/lib/backoffice/format";
import { ACTIVITIES } from "@/lib/school-visits";
import { Calendar } from "@/components/backoffice/CalendarDialog";
import { pendingTasks } from "@/lib/backoffice/tasks";
import { SITE_V2 } from "@/lib/features";
import { openTill } from "@/lib/caixa/till.server";

export const metadata = { title: "Dashboard" };

/** Página inicial do backoffice: atalhos, tarefas por fazer e o calendário das visitas. */
export default async function InicioPage({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const staff = await requireStaff();
  const passwordChanged = (await searchParams).password === "ok";
  const today = lisbonToday().date;
  const [y, m, d] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1))
    .toISOString()
    .slice(0, 10);
  const [tasks, till] = await Promise.all([
    pendingTasks(staff.can),
    SITE_V2 && staff.can("caixa.vender") ? openTill() : null,
  ]);

  return (
    <>
      <h1 className="bo-h1">Olá, {staff.name.split(" ")[0]}</h1>
      <p className="bo-sub">{dateLong(today)}</p>
      {passwordChanged && (
        <p className="bo-msg ok" role="status">
          Password guardada.
        </p>
      )}

      {SITE_V2 &&
        (staff.can("caixa.vender") || staff.can("bilheteira.checkin")) && (
          <div className="bo-home-actions">
            {SITE_V2 && staff.can("caixa.vender") && (
              <Link className="bo-home-action" href="/backoffice/caixa">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <rect x="3" y="11" width="18" height="9" rx="1" />
                  <path
                    d="M6 11V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6M9 7.5h6M3 15h18M10.5 17.5h3"
                    strokeLinecap="round"
                  />
                </svg>
                <strong>Vender</strong>
                <span>
                  {till
                    ? "Bilhetes e loja na receção · caixa aberta"
                    : "Bilhetes e loja na receção · abrir a caixa"}
                </span>
              </Link>
            )}
            {SITE_V2 && staff.can("bilheteira.checkin") && (
              <Link
                className="bo-home-action"
                href="/backoffice/bilheteira/checkin"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path
                    d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"
                    strokeLinecap="round"
                  />
                </svg>
                <strong>Check-in</strong>
                <span>Validar bilhetes à entrada</span>
              </Link>
            )}
          </div>
        )}

      <section aria-labelledby="todo-h" className="bo-todo">
        <h2 className="bo-bell-head" id="todo-h">
          Por fazer
        </h2>
        {tasks.length === 0 ? (
          <p className="bo-bell-empty">Está tudo em dia.</p>
        ) : (
          <ul>
            {tasks.map((t) => (
              <li key={t.key}>
                <Link className={t.urgent ? "urgent" : undefined} href={t.href}>
                  <strong>{t.title}</strong>
                  {t.detail && <span>{t.detail}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {staff.can("visitas") && (
        <section aria-label="Calendário" className="bo-cal-inline">
          <Calendar activities={ACTIVITIES} minDate={tomorrow} formInModal />
        </section>
      )}
    </>
  );
}
