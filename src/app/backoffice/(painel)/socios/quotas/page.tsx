import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { memberQuotas, members } from "@/lib/db/schema";
import { dateLong, dateTime, eur } from "@/lib/backoffice/format";
import { QUOTA_METHOD_LABEL, TIER_LABEL, TIER_PRICE, currentYear } from "@/lib/socios/tiers";
import { unpaidMembers } from "@/lib/socios/queries";
import { ReminderDialog } from "@/components/backoffice/socios/ReminderDialog";
import { WhatsAppButton } from "@/components/backoffice/socios/WhatsAppButton";

export const metadata = { title: "Quotas" };

type Props = { searchParams: Promise<{ ano?: string; ver?: string }> };

const REMINDER_SUBJECT = "Quota de {ano} · Museu da Lourinhã";
const REMINDER_BODY = `Olá {nome},

A sua quota de Guardião do Museu da Lourinhã relativa a {ano} ({valor}) ainda não está paga.

Pode pagá-la online, por MB WAY, Multibanco ou cartão, no botão abaixo. Também pode pagar na receção do Museu.

Obrigado por fazer parte desta missão.

Museu da Lourinhã`;

/** Quotas de um ano: quem pagou, quem falta, e lembrete por email a quem falta. */
export default async function QuotasPage({ searchParams }: Props) {
  await requirePerm("socios.quotas");
  const sp = await searchParams;
  const now = currentYear();
  const year = /^\d{4}$/.test(sp.ano ?? "") ? Number(sp.ano) : now;
  const tab = sp.ver === "pagas" ? "pagas" : "em-falta";
  const db = getDb();

  const [unpaid, paid] = await Promise.all([
    unpaidMembers(year),
    db
      .select({ q: memberQuotas, name: members.name, number: members.number, memberId: members.id })
      .from(memberQuotas)
      .innerJoin(members, eq(members.id, memberQuotas.memberId))
      .where(and(eq(memberQuotas.year, year), eq(memberQuotas.status, "paga")))
      .orderBy(sql`${memberQuotas.paidOn} desc`),
  ]);
  const received = paid.reduce((s, p) => s + p.q.amountCents, 0);
  const mailable = unpaid.filter((m) => m.email && TIER_PRICE[m.tier]);

  return (
    <>
      <div className="bo-title-row">
        <div>
          <h1 className="bo-h1">Quotas de {year}</h1>
          <p className="bo-sub">Ano civil (janeiro a dezembro). Sócios ativos com e sem a quota deste ano paga.</p>
        </div>
        <nav className="bo-tabs" aria-label="Ano">
          <Link className="bo-btn-sm" href={`?ano=${year - 1}&ver=${tab}`}>
            ‹ {year - 1}
          </Link>
          {year !== now && (
            <Link className="bo-btn-sm" href={`?ano=${now}&ver=${tab}`}>
              {now}
            </Link>
          )}
          <Link className="bo-btn-sm" href={`?ano=${year + 1}&ver=${tab}`}>
            {year + 1} ›
          </Link>
        </nav>
      </div>

      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Pagas</span>
          <strong>{paid.length}</strong>
        </div>
        <div className="bo-kpi">
          <span>Em falta (ativos)</span>
          <strong>{unpaid.length}</strong>
        </div>
        <div className="bo-kpi">
          <span>Recebido</span>
          <strong>{eur(received)}</strong>
        </div>
        <div className="bo-kpi">
          <span>Por receber</span>
          <strong>{eur(unpaid.reduce((s, m) => s + (TIER_PRICE[m.tier] ?? 0), 0))}</strong>
        </div>
      </div>

      <div className="bo-section">
        <ReminderDialog body={REMINDER_BODY} count={mailable.length} noEmail={unpaid.length - mailable.length} subject={REMINDER_SUBJECT} year={year} />
      </div>

      <nav className="bo-tabs" aria-label="Ver" style={{ marginBottom: 14 }}>
        <Link className={`bo-btn-sm${tab === "em-falta" ? " on" : ""}`} href={`?ano=${year}&ver=em-falta`} aria-current={tab === "em-falta" ? "page" : undefined}>
          Em falta ({unpaid.length})
        </Link>
        <Link className={`bo-btn-sm${tab === "pagas" ? " on" : ""}`} href={`?ano=${year}&ver=pagas`} aria-current={tab === "pagas" ? "page" : undefined}>
          Pagas ({paid.length})
        </Link>
      </nav>

      <div className="bo-section bo-scroll">
        {tab === "em-falta" ? (
          <table className="bo-table">
            <thead>
              <tr>
                <th className="num">N.º</th>
                <th>Nome</th>
                <th>Modalidade</th>
                <th className="num">Valor</th>
                <th>Último lembrete</th>
                <th className="bo-act">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {unpaid.map((m) => (
                <tr key={m.id}>
                  <td className="num">{m.number ?? "—"}</td>
                  <td>
                    <Link href={`/backoffice/socios/${m.id}`}>{m.name}</Link>
                    <div className="bo-muted">{m.email ?? `sem email${m.phone ? ` · ${m.phone}` : ""}`}</div>
                  </td>
                  <td>{TIER_LABEL[m.tier]}</td>
                  <td className="num">{TIER_PRICE[m.tier] ? eur(TIER_PRICE[m.tier]!) : "livre"}</td>
                  <td className="bo-muted">{m.lastReminderAt ? dateTime(m.lastReminderAt) : "—"}</td>
                  <td className="bo-act">{m.phone && TIER_PRICE[m.tier] && year === now ? <WhatsAppButton compact memberId={m.id} /> : null}</td>
                </tr>
              ))}
              {!unpaid.length && (
                <tr>
                  <td className="bo-muted" colSpan={6}>
                    Todos os sócios ativos têm a quota de {year} paga.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="bo-table">
            <thead>
              <tr>
                <th className="num">N.º</th>
                <th>Nome</th>
                <th className="num">Valor</th>
                <th>Forma</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              {paid.map((p) => (
                <tr key={p.q.id}>
                  <td className="num">{p.number ?? "—"}</td>
                  <td>
                    <Link href={`/backoffice/socios/${p.memberId}`}>{p.name}</Link>
                  </td>
                  <td className="num">{eur(p.q.amountCents)}</td>
                  <td>{QUOTA_METHOD_LABEL[p.q.method] ?? p.q.method}</td>
                  <td className="bo-muted">{dateLong(p.q.paidOn)}</td>
                </tr>
              ))}
              {!paid.length && (
                <tr>
                  <td className="bo-muted" colSpan={5}>
                    Ainda não há quotas de {year} pagas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
