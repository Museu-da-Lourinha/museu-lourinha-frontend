import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { recentTills } from "@/lib/caixa/till.server";
import { dateTime, eur } from "@/lib/backoffice/format";

export const metadata = { title: "Histórico de caixa" };
export const dynamic = "force-dynamic";

export default async function SessoesPage() {
  await requirePerm("caixa.sessoes");
  const tills = await recentTills(90);
  return (
    <>
      <div className="bo-title-row">
        <h1 className="bo-h1">Histórico de caixa</h1>
        <Link className="btn btn-az" href="/backoffice/caixa/sessao">
          Abertura e fecho
        </Link>
      </div>
      {tills.length ? (
        <div className="bo-scroll">
          <table className="bo-table">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Abertura</th>
                <th>Fecho</th>
                <th className="num">Vendas</th>
                <th className="num">Numerário esperado</th>
                <th className="num">Contado</th>
                <th className="num">Diferença</th>
              </tr>
            </thead>
            <tbody>
              {tills.map((t) => {
                const totals = t.totals as { sales?: number } | null;
                return (
                  <tr key={t.id}>
                    <td>
                      <Link href={`/backoffice/caixa/sessoes/${t.id}`}>#{t.number}</Link>
                    </td>
                    <td>
                      {dateTime(t.openedAt)} <span className="bo-muted">· {t.openedBy}</span>
                    </td>
                    <td>{t.status === "aberta" ? <span className="bo-badge ok">Aberta</span> : <>{dateTime(t.closedAt)} <span className="bo-muted">· {t.closedBy}</span></>}</td>
                    <td className="num">{totals?.sales != null ? eur(totals.sales) : "—"}</td>
                    <td className="num">{t.expectedCents != null ? eur(t.expectedCents) : "—"}</td>
                    <td className="num">{t.countedCents != null ? eur(t.countedCents) : "—"}</td>
                    <td className="num">
                      {t.differenceCents == null ? "—" : t.differenceCents === 0 ? "Certo" : <span className="bo-badge bad">{(t.differenceCents > 0 ? "+" : "−") + eur(Math.abs(t.differenceCents))}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="bo-muted">A caixa ainda não foi aberta.</p>
      )}
    </>
  );
}
