import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, sql } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { auditLog, shopOrderLines, shopOrders } from "@/lib/db/schema";
import { METHOD, STATUS, dateTime, eur } from "@/lib/backoffice/format";
import { FULFILLMENT, kg } from "@/lib/backoffice/shop-format";
import {
  cancelShopOrder,
  resendShopEmail,
  resolveShopAttention,
  retryShopInvoice,
  saveShopStaffNote,
  setShopFulfillment,
} from "@/lib/backoffice/shop-order-actions";
import { invoicingEnabled } from "@/lib/bilheteira/invoice.server";
import { shippingLines } from "@/lib/shop/email.server";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";

export const metadata = { title: "Loja · Encomenda" };

const ACTION: Record<string, string> = {
  "loja-novo": "Voltou a “por preparar”",
  "loja-preparado": "Marcada como preparada",
  "loja-enviado": "Marcada como enviada",
  "loja-entregue": "Marcada como entregue",
  "loja-nota": "Nota interna alterada",
  "loja-fatura": "Fatura pedida ao Vendus",
  "loja-email": "Email reenviado",
  "loja-alerta-resolvido": "Alerta resolvido",
  "loja-anulada": "Encomenda anulada",
};

export default async function LojaEncomendaPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requirePerm("loja.encomendas");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = getDb();
  const [o] = await db.select().from(shopOrders).where(eq(shopOrders.id, id));
  if (!o) notFound();
  const [lines, audit] = await Promise.all([
    db.select().from(shopOrderLines).where(eq(shopOrderLines.orderId, o.id)).orderBy(asc(shopOrderLines.sort)),
    db
      .select()
      .from(auditLog)
      .where(sql`${auditLog.details}->>'shopOrderId' = ${o.id}`)
      .orderBy(desc(auditLog.createdAt))
      .limit(50),
  ]);
  const st = STATUS[o.status];
  const ship = o.delivery === "envio";
  const vendus = invoicingEnabled();
  const step = o.fulfillment;

  return (
    <>
      <p className="bo-muted">
        <Link href="/backoffice/loja/encomendas">← Encomendas da loja</Link>
      </p>
      <h1 className="bo-h1">
        Encomenda #{o.number} <span className={`bo-badge ${st.tone}`}>{st.label}</span>{" "}
        {o.status === "paid" && <span className={`bo-badge ${FULFILLMENT[step].tone}`}>{ship || step !== "entregue" ? FULFILLMENT[step].label : "Levantada"}</span>}
      </h1>
      <p className="bo-sub">
        {ship ? `Envio CTT · ${o.shipZoneName ?? "—"} · ${kg(o.weightGrams)}` : "Levantamento no Museu"} · criada {dateTime(o.createdAt)}
      </p>

      {o.needsAttention && (
        <div className="bo-msg warn" style={{ marginBottom: 20 }}>
          Foi paga depois de expirar e o stock pode não chegar. Confirme se há os artigos; se não houver, contacte o cliente e reembolse.
          {staff.can("extra.problemas") && (
            <form action={resolveShopAttention.bind(null, o.id)} style={{ display: "inline", marginLeft: 10 }}>
              <button className="bo-btn-sm" type="submit">
                Há stock, resolver
              </button>
            </form>
          )}
        </div>
      )}

      {o.status === "paid" && (
        <div className="bo-section" style={{ marginBottom: 20 }}>
          <h2 className="bo-h2">Preparação</h2>
          <div className="bo-form-row" style={{ alignItems: "flex-end" }}>
            {step === "novo" && (
              <form action={setShopFulfillment.bind(null, o.id, "preparado")}>
                <button className="btn btn-az" type="submit">
                  Marcar como preparada
                </button>
              </form>
            )}
            {ship && (step === "novo" || step === "preparado") && (
              <form action={setShopFulfillment.bind(null, o.id, "enviado")} className="bo-form-row">
                <label>
                  Código de envio CTT (opcional)
                  <input defaultValue={o.trackingCode ?? ""} maxLength={60} name="tracking" placeholder="RR123456789PT" />
                </label>
                <button className={step === "preparado" ? "btn btn-az" : "bo-btn-sm"} type="submit">
                  Marcar como enviada
                </button>
              </form>
            )}
            {((ship && step === "enviado") || (!ship && (step === "novo" || step === "preparado"))) && (
              <form action={setShopFulfillment.bind(null, o.id, "entregue")}>
                <button className={!ship && step === "preparado" ? "btn btn-az" : "bo-btn-sm"} type="submit">
                  {ship ? "Marcar como entregue" : "Cliente levantou"}
                </button>
              </form>
            )}
            {step !== "novo" && (
              <form action={setShopFulfillment.bind(null, o.id, "novo")}>
                <button className="bo-btn-sm" type="submit">
                  Voltar a “por preparar”
                </button>
              </form>
            )}
          </div>
          <dl className="bo-dl" style={{ marginTop: 14 }}>
            <dt>Preparada</dt>
            <dd>{dateTime(o.preparedAt)}</dd>
            {ship && (
              <>
                <dt>Enviada</dt>
                <dd>
                  {dateTime(o.shippedAt)}
                  {o.trackingCode && ` · código ${o.trackingCode}`}
                </dd>
              </>
            )}
            <dt>{ship ? "Entregue" : "Levantada"}</dt>
            <dd>{dateTime(o.deliveredAt)}</dd>
          </dl>
        </div>
      )}

      <div className="bo-section bo-scroll" style={{ marginBottom: 20 }}>
        <h2 className="bo-h2">Artigos</h2>
        <table className="bo-table">
          <thead>
            <tr>
              <th>Artigo</th>
              <th>Ref.</th>
              <th className="num">Qtd.</th>
              <th className="num">Preço</th>
              <th className="num">IVA</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td>{l.productId ? <Link href={`/backoffice/loja/produtos/${l.productId}`}>{l.title}</Link> : l.title}</td>
                <td className="bo-muted">{l.sku ?? "—"}</td>
                <td className="num">{l.qty}</td>
                <td className="num">{eur(l.unitCents)}</td>
                <td className="num">{l.vatRate}%</td>
                <td className="num">{eur(l.totalCents)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={5}>{ship ? `Portes CTT (${o.shipZoneName ?? "—"}, ${kg(o.weightGrams)})` : "Levantamento no Museu"}</td>
              <td className="num">{o.shippingCents ? eur(o.shippingCents) : "Grátis"}</td>
            </tr>
            <tr>
              <td colSpan={5}>
                <strong>Total</strong>
              </td>
              <td className="num">
                <strong>{eur(o.totalCents)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
        {o.adult && <p className="bo-muted" style={{ marginTop: 10 }}>O cliente declarou ter 18 anos ou mais (bebidas alcoólicas).</p>}
      </div>

      <div className="bo-grid2">
        <div className="bo-section">
          <h2 className="bo-h2">Cliente</h2>
          <dl className="bo-dl">
            <dt>Nome</dt>
            <dd>{o.buyerName}</dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${o.buyerEmail}`}>{o.buyerEmail}</a>
            </dd>
            <dt>Telefone</dt>
            <dd>{o.buyerPhone ? <a href={`tel:${o.buyerPhone}`}>{o.buyerPhone}</a> : "—"}</dd>
            <dt>NIF</dt>
            <dd>{o.buyerNif ?? "—"}</dd>
            <dt>Idioma</dt>
            <dd>{o.locale.toUpperCase()}</dd>
            {ship && (
              <>
                <dt>Morada</dt>
                <dd style={{ whiteSpace: "pre-line" }}>{shippingLines(o, "pt").join("\n")}</dd>
              </>
            )}
            {o.note && (
              <>
                <dt>Nota do cliente</dt>
                <dd style={{ whiteSpace: "pre-line" }}>{o.note}</dd>
              </>
            )}
          </dl>
        </div>
        <div className="bo-section">
          <h2 className="bo-h2">Pagamento</h2>
          <dl className="bo-dl">
            <dt>Método</dt>
            <dd>{o.paymentMethod ? (METHOD[o.paymentMethod] ?? o.paymentMethod) : "—"}</dd>
            <dt>Paga</dt>
            <dd>{dateTime(o.paidAt)}</dd>
            {o.status === "pending" && (
              <>
                <dt>Reserva até</dt>
                <dd>{dateTime(o.expiresAt)}</dd>
              </>
            )}
            <dt>Email ao cliente</dt>
            <dd>{o.emailSentAt ? dateTime(o.emailSentAt) : o.emailAttempts ? `falhou (${o.emailAttempts}×)` : "—"}</dd>
            <dt>Aviso ao Museu</dt>
            <dd>{o.museumNotifiedAt ? dateTime(o.museumNotifiedAt) : process.env.LOJA_EMAIL_AVISO ? "—" : "desligado (falta LOJA_EMAIL_AVISO)"}</dd>
            <dt>Fatura</dt>
            <dd>
              {o.invoiceRef ? (
                <>
                  {o.invoiceRef} ({dateTime(o.invoicedAt)})
                  {o.vendusDocumentId && (
                    <>
                      {" · "}
                      <a href={`/api/backoffice/loja/fatura/${o.id}`} rel="noopener" target="_blank">
                        Ver PDF
                      </a>
                    </>
                  )}
                </>
              ) : o.status !== "paid" ? (
                "—"
              ) : vendus ? (
                o.invoiceError ? (
                  <span className="bo-msg warn" style={{ display: "block" }}>
                    O Vendus não emitiu a fatura ({o.invoiceAttempts}×): {o.invoiceError}
                  </span>
                ) : (
                  "a emitir no Vendus"
                )
              ) : (
                "Vendus desligado: emitir à mão"
              )}
            </dd>
          </dl>
          {(staff.can("extra.problemas") || staff.can("extra.reembolsos")) && (
            <div className="bo-form-row" style={{ marginTop: 14 }}>
              {staff.can("extra.problemas") && o.status === "paid" && vendus && !o.invoiceRef && (
                <form action={retryShopInvoice.bind(null, o.id)}>
                  <button className="bo-btn-sm" type="submit">
                    Emitir fatura agora
                  </button>
                </form>
              )}
              {staff.can("extra.problemas") && o.status === "paid" && (
                <form action={resendShopEmail.bind(null, o.id)}>
                  <button className="bo-btn-sm" type="submit">
                    Reenviar email ao cliente
                  </button>
                </form>
              )}
              {staff.can("extra.reembolsos") && o.status === "pending" && (
                <form action={cancelShopOrder.bind(null, o.id)}>
                  <ConfirmButton confirmLabel="Anular" message={`Anular a encomenda #${o.number}? O cliente deixa de poder pagá-la e o stock volta à loja.`}>
                    Anular encomenda
                  </ConfirmButton>
                </form>
              )}
            </div>
          )}
          {o.status === "paid" && (
            <p className="bo-muted" style={{ marginTop: 12 }}>
              Reembolsos: por agora fazem-se à mão (devolver o dinheiro e emitir nota de crédito no Vendus).
            </p>
          )}
        </div>
      </div>

      <div className="bo-section" style={{ marginTop: 20 }}>
        <h2 className="bo-h2">Nota interna</h2>
        <form action={saveShopStaffNote.bind(null, o.id)} className="bo-form-row">
          <label style={{ flex: "1 1 320px" }}>
            Só a equipa vê
            <textarea defaultValue={o.staffNote ?? ""} maxLength={1000} name="note" rows={3} />
          </label>
          <button className="btn btn-az" type="submit">
            Guardar
          </button>
        </form>
      </div>

      {audit.length > 0 && (
        <div className="bo-section bo-scroll" style={{ marginTop: 20 }}>
          <h2 className="bo-h2">Histórico</h2>
          <table className="bo-table">
            <tbody>
              {audit.map((a) => (
                <tr key={a.id}>
                  <td className="bo-muted">{dateTime(a.createdAt)}</td>
                  <td>{ACTION[a.action] ?? a.action}</td>
                  <td className="bo-muted">{a.userEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
