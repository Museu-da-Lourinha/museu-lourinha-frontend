import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import {
  tillById,
  tillMovementsOf,
  tillSalesOf,
  tillSummary,
  type TillTotals,
} from "@/lib/caixa/till.server";
import { dateTime, eur } from "@/lib/backoffice/format";
import {
  PrintButton,
  TillCloseForm,
  TillMovementForm,
} from "@/components/backoffice/caixa/TillForms";

export const metadata = { title: "Caixa" };
export const dynamic = "force-dynamic";

const METHOD_LABEL: Record<string, string> = {
  numerario: "Numerário",
  cartao: "Cartão",
  mbway: "MB WAY",
};
const MOVE_LABEL: Record<string, string> = {
  entrada: "Entrada",
  saida: "Saída",
  reembolso: "Devolução",
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fechada?: string }>;
};

/** Caixa aberta: resumo, movimentos e fecho. Caixa fechada: relatório (imprimível). */
export default async function SessaoCaixaPage({ params, searchParams }: Props) {
  await requirePerm("caixa.sessoes");
  const { id } = await params;
  const { fechada } = await searchParams;
  const s = await tillById(id);
  if (!s) notFound();
  const open = s.status === "aberta";
  const t: TillTotals =
    open || !s.totals ? await tillSummary(s) : (s.totals as TillTotals);
  const [moves, sales] = await Promise.all([
    tillMovementsOf(s.id),
    tillSalesOf(s.id),
  ]);
  const time = (d: Date) =>
    new Intl.DateTimeFormat("pt-PT", {
      timeZone: "Europe/Lisbon",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  const refundsTotal = t.refunds.numerario + t.refunds.cartao + t.refunds.mbway;

  return (
    <>
      <p className="bo-muted bo-print-hide">
        <Link href="/backoffice/caixa/sessoes">← Histórico de caixa</Link>
      </p>
      <div className="bo-title-row">
        <h1 className="bo-h1">
          Caixa n.º {s.number}{" "}
          {open ? (
            <span className="bo-badge ok">Aberta</span>
          ) : (
            <span className="bo-badge mute">Fechada</span>
          )}
        </h1>
        <div className="bo-row-actions">
          {open && (
            <Link className="btn btn-az bo-print-hide" href="/backoffice/caixa">
              Vender
            </Link>
          )}
          <PrintButton
            label={open ? "Imprimir resumo" : "Imprimir relatório"}
          />
        </div>
      </div>
      {fechada && (
        <p
          className="bo-msg ok bo-print-hide"
          role="status"
          style={{ marginBottom: 16 }}
        >
          Caixa fechada.
        </p>
      )}
      <p className="bo-sub">
        Aberta {dateTime(s.openedAt)} por {s.openedBy}
        {s.closedAt && ` · fechada ${dateTime(s.closedAt)} por ${s.closedBy}`}
      </p>

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Vendas ({t.salesCount})</span>
          <strong>{eur(t.sales)}</strong>
        </div>
        <div className="bo-kpi">
          <span>Numerário</span>
          <strong>{eur(t.byMethod.numerario)}</strong>
        </div>
        <div className="bo-kpi">
          <span>Cartão</span>
          <strong>{eur(t.byMethod.cartao)}</strong>
        </div>
        <div className="bo-kpi">
          <span>MB WAY</span>
          <strong>{eur(t.byMethod.mbway)}</strong>
        </div>
      </div>

      <div className="bo-grid2">
        <div className="bo-section">
          <h2 className="bo-h2">Numerário na gaveta</h2>
          <table className="bo-table">
            <tbody>
              <tr>
                <td>Fundo de caixa</td>
                <td className="num">{eur(s.openingFloatCents)}</td>
              </tr>
              <tr>
                <td>+ Vendas em numerário</td>
                <td className="num">{eur(t.byMethod.numerario)}</td>
              </tr>
              <tr>
                <td>+ Entradas</td>
                <td className="num">{eur(t.entradas)}</td>
              </tr>
              <tr>
                <td>− Saídas</td>
                <td className="num">{eur(t.saidas)}</td>
              </tr>
              <tr>
                <td>− Devoluções em numerário</td>
                <td className="num">{eur(t.refunds.numerario)}</td>
              </tr>
              <tr>
                <td>
                  <strong>Esperado</strong>
                </td>
                <td className="num">
                  <strong>
                    {eur(
                      open
                        ? t.expectedCash
                        : (s.expectedCents ?? t.expectedCash),
                    )}
                  </strong>
                </td>
              </tr>
              {!open && s.countedCents != null && (
                <>
                  <tr>
                    <td>Contado</td>
                    <td className="num">{eur(s.countedCents)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Diferença</strong>
                    </td>
                    <td className="num">
                      <strong className={s.differenceCents ? "bad" : ""}>
                        {s.differenceCents === 0
                          ? "Certo"
                          : `${(s.differenceCents ?? 0) > 0 ? "+" : "−"}${eur(Math.abs(s.differenceCents ?? 0))}`}
                      </strong>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
          {refundsTotal > 0 && (
            <p className="bo-muted" style={{ marginTop: 10 }}>
              Devoluções: {eur(refundsTotal)} (numerário{" "}
              {eur(t.refunds.numerario)} · cartão {eur(t.refunds.cartao)} · MB
              WAY {eur(t.refunds.mbway)}).
            </p>
          )}
          {s.note && <p style={{ marginTop: 10 }}>Nota: {s.note}</p>}
          {s.vendusError && (
            <p className="bo-msg warn bo-print-hide">Vendus: {s.vendusError}</p>
          )}
        </div>

        {open && (
          <div className="bo-section bo-print-hide">
            <h2 className="bo-h2">Fechar caixa</h2>
            <p className="bo-muted">
              Conte o numerário na gaveta. Cartão e MB WAY confirmam-se no talão
              de fecho do TPA e na app.
            </p>
            <TillCloseForm expectedCash={t.expectedCash} />
          </div>
        )}
      </div>

      <div className="bo-section">
        <h2 className="bo-h2">Movimentos de dinheiro</h2>
        {open && (
          <div className="bo-print-hide" style={{ marginBottom: 12 }}>
            <TillMovementForm />
          </div>
        )}
        {moves.length ? (
          <div className="bo-scroll">
            <table className="bo-table">
              <tbody>
                {moves.map((m) => (
                  <tr key={m.id}>
                    <td className="bo-muted">{time(m.createdAt)}</td>
                    <td>{MOVE_LABEL[m.kind]}</td>
                    <td>{m.reason}</td>
                    <td className="bo-muted">{m.staffEmail}</td>
                    <td className="num">
                      {(m.kind === "entrada" ? "+" : "−") + eur(m.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="bo-muted">Sem entradas nem saídas.</p>
        )}
      </div>

      <div className="bo-section">
        <h2 className="bo-h2">Vendas</h2>
        {sales.length ? (
          <div className="bo-scroll">
            <table className="bo-table">
              <tbody>
                {sales.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Link href={`/backoffice/caixa/vendas/${v.id}`}>
                        #{v.number}
                      </Link>
                    </td>
                    <td className="bo-muted">{time(v.createdAt)}</td>
                    <td>
                      {METHOD_LABEL[v.method]}
                      {v.status === "anulada" && (
                        <span className="bo-badge bad"> Anulada</span>
                      )}
                    </td>
                    <td>{v.invoiceRef ?? "—"}</td>
                    <td className="num">{eur(v.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="bo-muted">Sem vendas.</p>
        )}
      </div>
    </>
  );
}
