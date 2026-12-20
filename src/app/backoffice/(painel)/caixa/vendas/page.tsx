import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { posSalesOn } from "@/lib/caixa/sales.server";
import { addDays, lisbonToday } from "@/lib/bilheteira/availability";
import { dateLong, eur } from "@/lib/backoffice/format";

export const metadata = { title: "Vendas da receção" };
export const dynamic = "force-dynamic";

const METHOD_LABEL: Record<string, string> = { numerario: "Numerário", cartao: "Cartão", mbway: "MB WAY" };

type Props = { searchParams: Promise<{ dia?: string }> };

export default async function VendasCaixaPage({ searchParams }: Props) {
  await requirePerm("caixa.vendas");
  const today = lisbonToday().date;
  const { dia } = await searchParams;
  const day = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia <= today ? dia : today;
  const sales = await posSalesOn(day);
  const paid = sales.filter((s) => s.status === "paga");
  const byMethod = (m: string) => paid.filter((s) => s.method === m).reduce((n, s) => n + s.totalCents, 0);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" }).format(d);

  return (
    <>
      <div className="bo-title-row">
        <h1 className="bo-h1">Vendas da receção</h1>
        <Link className="btn btn-az" href="/backoffice/caixa">
          Nova venda
        </Link>
      </div>
      <nav aria-label="Dia" className="bo-tabs" style={{ marginBottom: 16 }}>
        <Link className="bo-btn-sm" href={`?dia=${addDays(day, -1)}`}>
          ‹ Dia anterior
        </Link>
        <strong style={{ padding: "0 8px" }}>{dateLong(day)}</strong>
        {day < today && (
          <Link className="bo-btn-sm" href={`?dia=${addDays(day, 1)}`}>
            Dia seguinte ›
          </Link>
        )}
      </nav>

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Total</span>
          <strong>{eur(paid.reduce((n, s) => n + s.totalCents, 0))}</strong>
        </div>
        <div className="bo-kpi">
          <span>Numerário</span>
          <strong>{eur(byMethod("numerario"))}</strong>
        </div>
        <div className="bo-kpi">
          <span>Cartão</span>
          <strong>{eur(byMethod("cartao"))}</strong>
        </div>
        <div className="bo-kpi">
          <span>MB WAY</span>
          <strong>{eur(byMethod("mbway"))}</strong>
        </div>
      </div>

      {sales.length ? (
        <div className="bo-scroll">
          <table className="bo-table">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Hora</th>
                <th>Artigos</th>
                <th>Pagamento</th>
                <th className="num">Total</th>
                <th>Fatura</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/backoffice/caixa/vendas/${s.id}`}>#{s.number}</Link>
                  </td>
                  <td className="bo-muted">{time(s.createdAt)}</td>
                  <td>
                    {s.lines.map((l) => `${l.qty} × ${l.title}`).join(", ")}
                    {s.status === "anulada" && <span className="bo-badge bad"> Anulada</span>}
                  </td>
                  <td>{METHOD_LABEL[s.method]}</td>
                  <td className="num">{eur(s.totalCents)}</td>
                  <td>{s.invoiceRef ?? (s.invoiceError ? <span className="bo-badge warn">Falhou</span> : <span className="bo-muted">—</span>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="bo-muted">Sem vendas neste dia.</p>
      )}
    </>
  );
}
