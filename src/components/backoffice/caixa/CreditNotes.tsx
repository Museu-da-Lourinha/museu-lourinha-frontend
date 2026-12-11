import { retryCreditNoteAction } from "@/lib/caixa/actions";
import { dateTime, eur } from "@/lib/backoffice/format";
import type { CreditNote } from "@/lib/db/schema";
import type { NoteLine } from "@/lib/caixa/refunds.server";

const METHOD: Record<string, string> = {
  numerario: "numerário",
  cartao: "cartão",
  mbway: "MB WAY",
  ifthenpay: "ifthenpay",
  transferencia: "transferência",
};

/** Lista das devoluções (notas de crédito) de uma venda ou encomenda. */
export function CreditNotes({ notes, isAdmin, vendus, back }: { notes: CreditNote[]; isAdmin: boolean; vendus: boolean; back: string }) {
  if (!notes.length) return null;
  return (
    <div className="bo-section">
      <h2 className="bo-h2">Devoluções</h2>
      <table className="bo-table">
        <tbody>
          {notes.map((n) => (
            <tr key={n.id}>
              <td>
                <strong>{eur(n.amountCents)}</strong> em {METHOD[n.refundMethod] ?? n.refundMethod}
                <div className="bo-muted">
                  {(n.lines as NoteLine[]).map((l) => `${l.qty} × ${l.title}`).join(", ")} · {n.reason}
                </div>
                <div className="bo-muted">
                  {dateTime(n.createdAt)} · {n.staffEmail}
                </div>
              </td>
              <td>
                {n.status === "emitida" ? (
                  <a href={`/api/backoffice/caixa/nota-credito/${n.id}`} rel="noopener" target="_blank">
                    {n.documentRef}
                  </a>
                ) : n.status === "sem-documento" ? (
                  <span className="bo-muted">Sem nota de crédito (a venda não foi faturada)</span>
                ) : (
                  <>
                    <span className="bo-badge warn">Nota de crédito por emitir</span>
                    {n.error && <div className="bo-muted">{n.error}</div>}
                    {isAdmin && vendus && (
                      <form action={retryCreditNoteAction.bind(null, n.id, back)} style={{ marginTop: 6 }}>
                        <button className="bo-btn-sm" type="submit">
                          Emitir agora
                        </button>
                      </form>
                    )}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
