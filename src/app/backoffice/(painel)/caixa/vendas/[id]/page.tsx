import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { posInvoicingEnabled, posSaleDetail } from "@/lib/caixa/sales.server";
import { retryPosInvoice } from "@/lib/caixa/actions";
import { dateTime, eur } from "@/lib/backoffice/format";

export const metadata = { title: "Venda na receção" };
export const dynamic = "force-dynamic";

const METHOD_LABEL: Record<string, string> = { numerario: "Numerário", cartao: "Cartão (TPA)", mbway: "MB WAY" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ nova?: string }> };

export default async function VendaCaixaPage({ params, searchParams }: Props) {
  await requireStaff();
  const { id } = await params;
  const { nova } = await searchParams;
  const d = await posSaleDetail(id);
  if (!d) notFound();
  const { sale: s, lines } = d;
  const vendus = posInvoicingEnabled();

  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/caixa/vendas">← Vendas da receção</Link>
      </p>
      <div className="bo-title-row">
        <h1 className="bo-h1">
          Venda #{s.number} {s.status === "anulada" && <span className="bo-badge bad">Anulada</span>}
        </h1>
        <Link className="btn btn-az" href="/backoffice/caixa">
          Nova venda
        </Link>
      </div>

      {nova && (
        <p className="bo-msg ok" role="status" style={{ marginBottom: 16 }}>
          Venda registada{s.method === "numerario" && s.changeCents != null ? ` · troco ${eur(s.changeCents)}` : ""}.
        </p>
      )}

      <div className="bo-grid2">
        <div className="bo-section">
          <h2 className="bo-h2">Artigos</h2>
          <table className="bo-table">
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.qty} × {l.title}
                  </td>
                  <td className="num">{eur(l.unitCents)}</td>
                  <td className="num">{eur(l.totalCents)}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Total</strong>
                </td>
                <td />
                <td className="num">
                  <strong>{eur(s.totalCents)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          {lines.some((l) => l.orderId) && (
            <p className="bo-muted" style={{ marginTop: 10 }}>
              Bilhetes:{" "}
              {[...new Set(lines.filter((l) => l.orderId).map((l) => l.orderId!))].map((oid, i) => (
                <span key={oid}>
                  {i > 0 && " · "}
                  <Link href={`/backoffice/bilheteira/encomendas/${oid}`}>ver encomenda</Link>
                </span>
              ))}
            </p>
          )}
        </div>

        <div className="bo-section">
          <h2 className="bo-h2">Pagamento e fatura</h2>
          <dl className="bo-dl">
            <dt>Forma</dt>
            <dd>{METHOD_LABEL[s.method]}</dd>
            {s.cashGivenCents != null && (
              <>
                <dt>Entregue</dt>
                <dd>
                  {eur(s.cashGivenCents)} · troco {eur(s.changeCents ?? 0)}
                </dd>
              </>
            )}
            <dt>Data</dt>
            <dd>{dateTime(s.createdAt)}</dd>
            <dt>Operador</dt>
            <dd>{s.staffEmail}</dd>
            <dt>Cliente</dt>
            <dd>{[s.buyerName, s.buyerNif && `NIF ${s.buyerNif}`, s.buyerEmail].filter(Boolean).join(" · ") || "Consumidor final"}</dd>
            <dt>Fatura</dt>
            <dd>{s.invoiceRef ?? (s.totalCents === 0 ? "Sem valor a faturar" : vendus ? "Por emitir" : "Vendus por ligar")}</dd>
          </dl>
          {s.invoiceError && !s.invoiceRef && (
            <p className="bo-msg warn" style={{ marginTop: 12 }}>
              O Vendus não emitiu a fatura ({s.invoiceAttempts}×): {s.invoiceError}
            </p>
          )}
          <div className="bo-row-actions" style={{ marginTop: 14 }}>
            {s.vendusDocumentId && (
              <>
                <a className="btn btn-az" href={`/api/backoffice/caixa/talao/${s.id}`} rel="noopener" target="_blank">
                  Imprimir talão
                </a>
                <a className="bo-btn-sm" href={`/api/backoffice/caixa/fatura/${s.id}`} rel="noopener" target="_blank">
                  PDF (A4)
                </a>
              </>
            )}
            {!s.invoiceRef && vendus && s.totalCents > 0 && s.status === "paga" && (
              <form action={retryPosInvoice.bind(null, s.id)}>
                <button className="bo-btn-sm" type="submit">
                  Emitir fatura agora
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
