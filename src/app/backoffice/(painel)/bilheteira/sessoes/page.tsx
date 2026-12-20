import { requirePerm } from "@/lib/auth/session";
import Link from "next/link";
import { sessionOccupancy } from "@/lib/backoffice/queries";
import { dateLong } from "@/lib/backoffice/format";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";
import { Select } from "@/components/backoffice/Select";

export const metadata = { title: "Sessões" };

type Props = { searchParams: Promise<{ de?: string; dias?: string }> };

/** Ocupação das próximas sessões: vendidos, reservados (à espera de pagamento) e entradas. */
export default async function SessoesPage({ searchParams }: Props) {
  await requirePerm("bilheteira.sessoes");
  const sp = await searchParams;
  const from = sp.de && /^\d{4}-\d{2}-\d{2}$/.test(sp.de) ? sp.de : lisbonToday().date;
  const days = [7, 14, 31].includes(Number(sp.dias)) ? Number(sp.dias) : 14;
  const to = addDays(from, days - 1);
  const rows = await sessionOccupancy(from, to);
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);

  return (
    <>
      <h1 className="bo-h1">Sessões</h1>
      <p className="bo-sub">Lugares vendidos por sessão, de {dateLong(from)} a {dateLong(to)}. Só aparecem sessões com reservas.</p>
      <form className="bo-filters">
        <label>
          A partir de
          <input defaultValue={from} name="de" type="date" />
        </label>
        <label>
          Período
          <Select name="dias" defaultValue={String(days)} options={[{ value: "7", label: "7 dias" }, { value: "14", label: "14 dias" }, { value: "31", label: "31 dias" }]} />
        </label>
        <button className="btn btn-az" type="submit">
          Ver
        </button>
      </form>

      {[...byDate.entries()].map(([date, list]) => (
        <div key={date} className="bo-section">
          <h2 className="bo-h2">{dateLong(date)}</h2>
          <div className="bo-scroll">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Visita</th>
                  <th className="num">Vendidos</th>
                  <th className="num">A aguardar pagamento</th>
                  <th className="num">Livres</th>
                  <th className="num">Entradas</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const cap = r.capacity;
                  const free = cap === null ? null : Math.max(0, cap - r.paidSeats - r.pendingSeats);
                  return (
                    <tr key={`${r.product}-${r.session}`}>
                      <td>{r.session}</td>
                      <td>
                        {r.name}
                        {cap !== null && (
                          <div className="bo-meter" title={`${r.paidSeats + r.pendingSeats} de ${cap}`}>
                            <i style={{ width: `${Math.min(100, (r.paidSeats / cap) * 100)}%` }} />
                            <b
                              style={{
                                left: `${Math.min(100, (r.paidSeats / cap) * 100)}%`,
                                width: `${Math.min(100, (r.pendingSeats / cap) * 100)}%`,
                              }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="num">
                        {r.paidSeats}
                        {cap !== null && ` / ${cap}`}
                      </td>
                      <td className="num">{r.pendingSeats || "—"}</td>
                      <td className="num">{free === null ? "sem limite" : free}</td>
                      <td className="num">
                        {r.ticketsUsed} / {r.ticketsTotal}
                      </td>
                      <td className="num">
                        <Link href={`/backoffice/bilheteira/encomendas?visita=${date}`}>encomendas</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {!rows.length && <p className="bo-muted">Sem reservas neste período.</p>}
    </>
  );
}
