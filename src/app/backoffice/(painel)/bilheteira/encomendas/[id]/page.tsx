import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { orderDetail } from "@/lib/backoffice/queries";
import { METHOD, STATUS, dateLong, dateTime, eur } from "@/lib/backoffice/format";
import { issueInvoice, markInvoiced, refundOrder, resendTicketEmail, resolveAttention, undoCheckIn } from "@/lib/backoffice/actions";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";
import { creditNotesFor } from "@/lib/caixa/refunds.server";
import { CreditNotes } from "@/components/backoffice/caixa/CreditNotes";

export const metadata = { title: "Encomenda" };

const ACTION: Record<string, string> = {
  checkin: "Check-in",
  "checkin-undo": "Check-in anulado",
  invoice: "Fatura registada",
  "invoice-vendus": "Fatura pedida ao Vendus",
  "email-resend": "Email reenviado",
  refund: "Reembolso / anulação",
  "attention-resolved": "Alerta resolvido",
};

export default async function EncomendaPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requirePerm("bilheteira.encomendas");
  /** Entradas anteriores a isto só a administração pode anular (ver undoCheckIn). */
  const undoLimit = new Date(new Date().getTime() - 15 * 60_000);
  const { id } = await params;
  const d = await orderDetail(id);
  if (!d) notFound();
  const { order: o, lines, tickets, events, audit } = d;
  const st = STATUS[o.status];
  const vendus = invoicingEnabled();
  const notes = await creditNotesFor({ orderId: o.id });
  const lineName = (lid: string) => lines.find((l) => l.id === lid)?.ticketName ?? "";

  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/bilheteira/encomendas">← Encomendas</Link>
      </p>
      <h1 className="bo-h1">
        Encomenda #{o.number} <span className={`bo-badge ${st.tone}`}>{st.label}</span>
      </h1>
      <p className="bo-sub">
        {o.productName} · {dateLong(o.visitDate)} · {o.sessionStart}
      </p>

      {o.needsAttention && (
        <div className="bo-msg warn" style={{ marginBottom: 20 }}>
          Paga depois de expirar, quando a sessão já estava cheia. Confirme se há lugar ou reembolse.
          {staff.can("extra.problemas") && (
            <form action={resolveAttention.bind(null, o.id)} style={{ display: "inline", marginLeft: 10 }}>
              <button className="bo-btn-sm" type="submit">
                Há lugar, resolver
              </button>
            </form>
          )}
        </div>
      )}

      <div className="bo-grid2">
        <div className="bo-section">
          <h2 className="bo-h2">Comprador</h2>
          <dl className="bo-dl">
            <dt>Nome</dt>
            <dd>{o.buyerName}</dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${o.buyerEmail}`}>{o.buyerEmail}</a>
            </dd>
            <dt>NIF</dt>
            <dd>{o.buyerNif ?? "—"}</dd>
            <dt>Idioma</dt>
            <dd>{o.locale.toUpperCase()}</dd>
          </dl>
        </div>
        <div className="bo-section">
          <h2 className="bo-h2">Pagamento</h2>
          <dl className="bo-dl">
            <dt>Total</dt>
            <dd>{eur(o.totalCents)}</dd>
            <dt>Método</dt>
            <dd>{o.paymentMethod ? (METHOD[o.paymentMethod] ?? o.paymentMethod) : "—"}</dd>
            <dt>Criada</dt>
            <dd>{dateTime(o.createdAt)}</dd>
            <dt>Paga</dt>
            <dd>{dateTime(o.paidAt)}</dd>
            {o.status === "pending" && (
              <>
                <dt>Lugares até</dt>
                <dd>{dateTime(o.expiresAt)}</dd>
              </>
            )}
            <dt>Email bilhetes</dt>
            <dd>{o.emailSentAt ? dateTime(o.emailSentAt) : o.emailAttempts ? `falhou (${o.emailAttempts}×)` : "—"}</dd>
          </dl>
        </div>
      </div>

      <div className="bo-section" style={{ marginTop: 20 }}>
        <h2 className="bo-h2">Bilhetes</h2>
        <table className="bo-table" style={{ marginBottom: 14 }}>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td>
                  {l.qty} × {l.ticketName}
                </td>
                <td className="num">{eur(l.unitCents)}</td>
                <td className="num">{eur(l.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {tickets.length > 0 && (
          <ul className="bo-codes">
            {tickets.map((t) => (
              <li key={t.id}>
                <span>
                  <code>{t.code}</code>
                  <div className="bo-muted" style={{ fontSize: 13 }}>
                    {lineName(t.orderLineId)}
                    {t.status === "used" && ` · entrou ${dateTime(t.usedAt)}`}
                  </div>
                </span>
                {t.status === "used" && !staff.can("extra.checkin") && t.usedAt && t.usedAt < undoLimit ? (
                  <span className="bo-badge mute" title="Passados 15 minutos, só quem tem a permissão para anular check-ins antigos o pode fazer">
                    Entrou
                  </span>
                ) : t.status === "used" ? (
                  <form action={undoCheckIn.bind(null, t.code)}>
                    <button className="bo-btn-sm" title="Anular o check-in" type="submit">
                      Anular entrada
                    </button>
                  </form>
                ) : (
                  <span className={`bo-badge ${t.status === "void" ? "bad" : "ok"}`}>{t.status === "void" ? "Anulado" : "Válido"}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {o.status === "paid" && (
        <div className="bo-grid2">
          <div className="bo-section">
            <h2 className="bo-h2">Fatura</h2>
            {o.invoiceRef ? (
              <p>
                Emitida: <strong>{o.invoiceRef}</strong> ({dateTime(o.invoicedAt)})
                {o.vendusDocumentId && (
                  <>
                    {" · "}
                    <a href={`/api/backoffice/bilheteira/fatura/${o.id}`} rel="noopener" target="_blank">
                      Ver PDF
                    </a>
                  </>
                )}
              </p>
            ) : vendus && o.totalCents > 0 ? (
              <>
                {o.invoiceError ? (
                  <p className="bo-msg warn">
                    O Vendus não emitiu a fatura ({o.invoiceAttempts}×): {o.invoiceError}
                  </p>
                ) : (
                  <p className="bo-muted">A fatura é emitida automaticamente no Vendus{o.buyerNif ? ` com o NIF ${o.buyerNif}` : ""}.</p>
                )}
                <form action={issueInvoice.bind(null, o.id)} style={{ marginTop: 10 }}>
                  <button className="bo-btn-sm" type="submit">
                    Emitir fatura agora
                  </button>
                </form>
              </>
            ) : (
              <p className="bo-muted">Ainda não registada. A fatura é emitida à mão na receção{o.buyerNif ? ` com o NIF ${o.buyerNif}` : ""}.</p>
            )}
            {!o.vendusDocumentId && (
              <form action={markInvoiced.bind(null, o.id)} className="bo-form-row" style={{ marginTop: 10 }}>
                <label>
                  N.º da fatura{vendus ? " (emitida à mão)" : ""}
                  <input defaultValue={o.invoiceRef ?? ""} name="invoiceRef" placeholder="FR 2026/123" required />
                </label>
                <button className="btn btn-az" type="submit">
                  Guardar
                </button>
              </form>
            )}
          </div>
          <div className="bo-section">
            <h2 className="bo-h2">Ações</h2>
            <form action={resendTicketEmail.bind(null, o.id)} style={{ marginBottom: 14 }}>
              <button className="bo-btn-sm" type="submit">
                Reenviar email com os bilhetes
              </button>
            </form>
            {o.posSaleId ? (
              <p className="bo-muted">
                Venda na receção: as devoluções fazem-se na <Link href={`/backoffice/caixa/vendas/${o.posSaleId}`}>venda</Link>.
              </p>
            ) : staff.can("extra.reembolsos") && o.status === "paid" && (
              <details>
                <summary className="bo-btn-sm bad" style={{ display: "inline-block", cursor: "pointer" }}>
                  Anular e reembolsar…
                </summary>
                <form action={refundOrder.bind(null, o.id)} className="bo-form" style={{ marginTop: 12 }}>
                  <p className="bo-msg warn">
                    Os bilhetes ficam anulados e os lugares libertados. O dinheiro devolve-se no backoffice da ifthenpay (MB WAY e cartão)
                    ou por transferência (Multibanco).
                    {o.invoiceRef ? " É emitida uma nota de crédito no Vendus." : ""}
                  </p>
                  <label>
                    Motivo
                    <input name="reason" required />
                  </label>
                  <button className="bo-btn-sm bad" type="submit">
                    Confirmar anulação
                  </button>
                </form>
              </details>
            )}
          </div>
        </div>
      )}

      <CreditNotes back={`/backoffice/bilheteira/encomendas/${o.id}`} isAdmin={staff.can("extra.reembolsos")} notes={notes} vendus={vendus} />

      <div className="bo-section" style={{ marginTop: 20 }}>
        <h2 className="bo-h2">Histórico</h2>
        <table className="bo-table">
          <tbody>
            {[
              ...audit.map((a) => ({ at: a.createdAt, text: `${ACTION[a.action] ?? a.action} · ${a.userEmail}`, extra: a.details })),
              ...events.map((e) => ({ at: e.receivedAt, text: `Pagamento (${e.source}): ${e.outcome}`, extra: null })),
              { at: o.createdAt, text: "Encomenda criada no site", extra: null },
            ]
              .sort((a, b) => +new Date(b.at) - +new Date(a.at))
              .map((h, i) => (
                <tr key={i}>
                  <td className="bo-muted" style={{ whiteSpace: "nowrap" }}>
                    {dateTime(h.at)}
                  </td>
                  <td>
                    {h.text}
                    {h.extra ? <span className="bo-muted"> · {JSON.stringify(h.extra)}</span> : null}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
