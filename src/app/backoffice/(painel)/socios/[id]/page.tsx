import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { memberPayments, memberQuotas, members } from "@/lib/db/schema";
import { dateLong, dateTime, eur, METHOD } from "@/lib/backoffice/format";
import { lisbonToday } from "@/lib/bilheteira/availability";
import { deleteMember, issueQuotaInvoice, voidQuota } from "@/lib/backoffice/socios-actions";
import { quotaInvoicingEnabled } from "@/lib/socios/invoice.server";
import { MEMBER_STATUS_LABEL, QUOTA_METHOD_LABEL, TIER_LABEL, TIER_PRICE, currentYear } from "@/lib/socios/tiers";
import { MemberForm } from "@/components/backoffice/socios/MemberForm";
import { QuotaForm } from "@/components/backoffice/socios/QuotaForm";
import { MemberAccessButton } from "@/components/backoffice/socios/MemberAccessButton";
import { ConfirmButton } from "@/components/backoffice/ConfirmButton";
import { WhatsAppButton } from "@/components/backoffice/socios/WhatsAppButton";

export const metadata = { title: "Sócio" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> };

const PAY_STATUS: Record<string, string> = { pending: "À espera", paid: "Pago", expired: "Expirado", cancelled: "Cancelado", refunded: "Reembolsado" };

export default async function SocioPage({ params, searchParams }: Props) {
  const staff = await requirePerm("socios.lista", "socios.quotas");
  const { id } = await params;
  const { novo } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = getDb();
  const [m] = await db.select().from(members).where(eq(members.id, id));
  if (!m) notFound();
  const [quotas, payments] = await Promise.all([
    db.select().from(memberQuotas).where(eq(memberQuotas.memberId, id)).orderBy(desc(memberQuotas.year)),
    db.select().from(memberPayments).where(eq(memberPayments.memberId, id)).orderBy(desc(memberPayments.createdAt)).limit(20),
  ]);
  const year = currentYear();
  const paidYears = new Set(quotas.filter((q) => q.status === "paga").map((q) => q.year));
  const nextYear = paidYears.has(year) ? year + 1 : year;
  const price = TIER_PRICE[m.tier];
  const vendus = quotaInvoicingEnabled();

  return (
    <>
      <p className="bo-sub">
        <Link href="/backoffice/socios">← Sócios</Link>
      </p>
      <h1 className="bo-h1">{m.name}</h1>
      <p className="bo-sub">
        {m.number ? `Sócio n.º ${m.number}` : "Sem número"} · {TIER_LABEL[m.tier]} · {MEMBER_STATUS_LABEL[m.status]}
        {m.joinedOn ? ` · desde ${dateLong(m.joinedOn)}` : ""}
        {m.source === "online" ? " · inscrito no site" : m.source === "importacao" ? " · importado" : ""}
      </p>
      {novo && <p className="bo-msg ok">Sócio criado.</p>}
      {m.status === "pendente" && (
        <p className="bo-msg">Inscrição por concluir: fica ativa quando a quota de {year} for paga (online ou registada aqui).</p>
      )}

      <div className="bo-grid2">
        <section className="bo-section">
          <h2 className="bo-h2">Dados</h2>
          <MemberForm key={m.updatedAt.toISOString()} member={m} />
        </section>

        <div>
          <section className="bo-section">
            <h2 className="bo-h2">Quotas</h2>
            <p className={`bo-msg ${paidYears.has(year) ? "ok" : "bad"}`} style={{ marginTop: 0 }}>
              Quota de {year}: {paidYears.has(year) ? "paga" : "em falta"}
            </p>
            {quotas.length ? (
              <div className="bo-scroll">
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>Ano</th>
                      <th className="num">Valor</th>
                      <th>Forma</th>
                      <th>Data</th>
                      <th className="bo-act">
                        <span className="sr-only">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {quotas.map((q) => (
                      <tr key={q.id} style={q.status === "anulada" ? { opacity: 0.55 } : undefined}>
                        <td>
                          {q.year}
                          {q.status === "anulada" && <div className="bo-muted">anulada</div>}
                        </td>
                        <td className="num">{eur(q.amountCents)}</td>
                        <td>
                          {QUOTA_METHOD_LABEL[q.method] ?? q.method}
                          {q.note && <div className="bo-muted">{q.note}</div>}
                        </td>
                        <td className="bo-muted">
                          {dateLong(q.paidOn)}
                          {q.recordedBy && q.recordedBy !== "online" && <div>{q.recordedBy}</div>}
                        </td>
                        <td className="bo-act">
                          {q.status === "paga" && (
                            <form action={voidQuota.bind(null, m.id, q.id)}>
                              <ConfirmButton message={`Anular a quota de ${q.year}? Use só se foi registada por engano.`} confirmLabel="Anular">
                                Anular
                              </ConfirmButton>
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="bo-muted">Ainda não há quotas registadas.</p>
            )}
          </section>

          <section className="bo-section">
            <h2 className="bo-h2">Registar pagamento</h2>
            <p className="bo-muted" style={{ marginTop: 0 }}>
              Para quotas pagas na receção, por transferência ou por MB WAY direto. Os pagamentos online ficam registados sozinhos.
            </p>
            <QuotaForm key={nextYear} amount={price ? (price / 100).toFixed(2) : ""} memberId={m.id} today={lisbonToday().date} year={nextYear} />
          </section>

          <section className="bo-section">
            <h2 className="bo-h2">Área de sócio</h2>
            <p className="bo-muted" style={{ marginTop: 0 }}>
              {m.email ? `Entra com o email ${m.email}.` : "Sem email: não pode entrar na área de sócio."}
              {m.lastLoginAt ? ` Última entrada: ${dateTime(m.lastLoginAt)}.` : " Ainda não entrou."}
              {m.lastReminderAt ? ` Último lembrete de quota: ${dateTime(m.lastReminderAt)}.` : ""}
            </p>
            <MemberAccessButton disabled={!m.email} memberId={m.id} />
            {m.phone && price && m.status !== "inativo" && !paidYears.has(year) && (
              <div style={{ marginTop: 14 }}>
                <p className="bo-muted" style={{ margin: "0 0 8px" }}>
                  Quota de {year} por pagar: envie por WhatsApp o link pessoal para pagar (MB WAY, Multibanco ou cartão). O link é válido 30 dias.
                </p>
                <WhatsAppButton memberId={m.id} />
              </div>
            )}
          </section>

          {payments.length > 0 && (
            <section className="bo-section">
              <h2 className="bo-h2">Pagamentos online</h2>
              <div className="bo-scroll">
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>N.º</th>
                      <th>Quota</th>
                      <th className="num">Valor</th>
                      <th>Estado</th>
                      <th>Data</th>
                      <th>Fatura</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="bo-muted">#{p.number}</td>
                        <td>{p.year}</td>
                        <td className="num">{eur(p.amountCents)}</td>
                        <td>
                          {PAY_STATUS[p.status] ?? p.status}
                          {p.paymentMethod && <div className="bo-muted">{METHOD[p.paymentMethod] ?? p.paymentMethod}</div>}
                        </td>
                        <td className="bo-muted">{dateTime(p.paidAt ?? p.createdAt)}</td>
                        <td>
                          {p.invoiceRef ? (
                            p.vendusDocumentId ? (
                              <a href={`/api/backoffice/socios/fatura/${p.id}`} rel="noopener" target="_blank">
                                {p.invoiceRef}
                              </a>
                            ) : (
                              p.invoiceRef
                            )
                          ) : vendus && p.status === "paid" ? (
                            <>
                              {p.invoiceError && (
                                <div className="bo-muted" title={p.invoiceError}>
                                  falhou ({p.invoiceAttempts}×)
                                </div>
                              )}
                              <form action={issueQuotaInvoice.bind(null, m.id, p.id)}>
                                <button className="bo-btn-sm" type="submit">
                                  Emitir
                                </button>
                              </form>
                            </>
                          ) : (
                            <span className="bo-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      {staff.can("extra.apagar") && (
        <form action={deleteMember.bind(null, m.id)} style={{ marginTop: 20 }}>
          <ConfirmButton message={`Apagar ${m.name} e todo o histórico de quotas? Não é possível desfazer. Para quem deixou de ser sócio, use o estado "Inativo".`} confirmLabel="Apagar">
            Apagar sócio
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
