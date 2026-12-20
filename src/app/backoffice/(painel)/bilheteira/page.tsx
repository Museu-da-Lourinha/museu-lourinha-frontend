import { requirePerm } from "@/lib/auth/session";
import Link from "next/link";
import { defaultPeriod, salesStats, sessionOccupancy } from "@/lib/backoffice/queries";
import { METHOD, dateLong, eur } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";

export const metadata = { title: "Vendas" };

type Props = { searchParams: Promise<{ dias?: string }> };

export default async function PainelPage({ searchParams }: Props) {
  await requirePerm("bilheteira.vendas");
  const { dias } = await searchParams;
  const days = [7, 30, 90, 365].includes(Number(dias)) ? Number(dias) : 30;
  const period = defaultPeriod(days);
  const today = lisbonToday().date;
  const [s, todaySessions] = await Promise.all([salesStats(period), sessionOccupancy(today, today)]);
  const max = Math.max(1, ...s.byDay.map((d) => d.revenue));

  return (
    <>
      <h1 className="bo-h1">Vendas</h1>
      <p className="bo-sub">
        Vendas pagas nos últimos{" "}
        {[7, 30, 90, 365].map((d, i) => (
          <span key={d}>
            {i > 0 && " · "}
            {d === days ? <strong>{d} dias</strong> : <Link href={`/backoffice/bilheteira?dias=${d}`}>{d} dias</Link>}
          </span>
        ))}
      </p>

      {(s.attention.length > 0 || s.emailFailures.length > 0) && (
        <div className="bo-section">
          <h2 className="bo-h2">A precisar de atenção</h2>
          {s.attention.map((o) => (
            <p key={o.id} className="bo-msg warn">
              Encomenda <Link href={`/backoffice/bilheteira/encomendas/${o.id}`}>#{o.number}</Link> ({o.buyerName}, {o.productName}) foi paga depois
              de expirar e a sessão já estava cheia: confirmar lugar ou reembolsar.
            </p>
          ))}
          {s.emailFailures.map((o) => (
            <p key={o.id} className="bo-msg bad">
              O email dos bilhetes da encomenda <Link href={`/backoffice/bilheteira/encomendas/${o.id}`}>#{o.number}</Link> ({o.buyerEmail}) ainda
              não foi enviado.
            </p>
          ))}
        </div>
      )}

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Receita</span>
          <strong>{eur(s.totals.revenue)}</strong>
        </div>
        <div className="bo-kpi">
          <span>Encomendas</span>
          <strong>{s.totals.orders}</strong>
        </div>
        <div className="bo-kpi">
          <span>Visitantes</span>
          <strong>{s.totals.seats}</strong>
        </div>
        <div className="bo-kpi">
          <span>Valor médio</span>
          <strong>{eur(s.totals.orders ? Math.round(s.totals.revenue / s.totals.orders) : 0)}</strong>
        </div>
      </div>

      <div className="bo-section">
        <h2 className="bo-h2">Receita por dia</h2>
        <div aria-label="Receita por dia" className="bo-bars" role="img">
          {s.byDay.map((d) => (
            <div key={d.day} style={{ height: `${(d.revenue / max) * 100}%` }} title={`${dateLong(d.day)}: ${eur(d.revenue)} (${d.orders})`} />
          ))}
        </div>
        <div className="bo-bars-axis">
          <span>{dateLong(period.from)}</span>
          <span>{dateLong(period.to)}</span>
        </div>
      </div>

      <div className="bo-grid2">
        <div className="bo-section">
          <h2 className="bo-h2">Por visita</h2>
          <table className="bo-table">
            <thead>
              <tr>
                <th>Visita</th>
                <th className="num">Enc.</th>
                <th className="num">Pessoas</th>
                <th className="num">Receita</th>
              </tr>
            </thead>
            <tbody>
              {s.byProduct.map((p) => (
                <tr key={p.product}>
                  <td>{p.name}</td>
                  <td className="num">{p.orders}</td>
                  <td className="num">{p.seats}</td>
                  <td className="num">{eur(p.revenue)}</td>
                </tr>
              ))}
              {!s.byProduct.length && (
                <tr>
                  <td className="bo-muted" colSpan={4}>
                    Sem vendas neste período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bo-section">
          <h2 className="bo-h2">Por método de pagamento</h2>
          <table className="bo-table">
            <thead>
              <tr>
                <th>Método</th>
                <th className="num">Enc.</th>
                <th className="num">Receita</th>
              </tr>
            </thead>
            <tbody>
              {s.byMethod.map((m) => (
                <tr key={m.method}>
                  <td>{METHOD[m.method] ?? m.method}</td>
                  <td className="num">{m.orders}</td>
                  <td className="num">{eur(m.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bo-section" style={{ marginTop: 20 }}>
        <h2 className="bo-h2">Hoje · {dateLong(today)}</h2>
        {todaySessions.length ? (
          <table className="bo-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Visita</th>
                <th className="num">Vendidos</th>
                <th className="num">Entradas</th>
              </tr>
            </thead>
            <tbody>
              {todaySessions.map((r) => (
                <tr key={`${r.product}-${r.session}`}>
                  <td>{r.session}</td>
                  <td>{r.name}</td>
                  <td className="num">
                    {r.paidSeats}
                    {r.capacity !== null && ` / ${r.capacity}`}
                  </td>
                  <td className="num">
                    {r.ticketsUsed} / {r.ticketsTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bo-muted">Sem bilhetes vendidos para hoje.</p>
        )}
      </div>
    </>
  );
}
