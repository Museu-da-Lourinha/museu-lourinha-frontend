import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { SITE_V2 } from "@/lib/features";
import {
  activityStats,
  defaultPeriod,
  salesStats,
} from "@/lib/backoffice/queries";
import { dateLong, eur } from "@/lib/backoffice/format";
import { addDays } from "@/lib/bilheteira/availability";
import {
  analyticsConfigured,
  visitsBy,
  visitsByDay,
  visitsCount,
  type Result,
  type Row,
} from "@/lib/backoffice/web-analytics";

export const metadata = { title: "Estatísticas" };

type Props = { searchParams: Promise<{ dias?: string }> };

const PERIODS = [7, 30, 90, 365];
const PERIOD_LABEL: Record<number, string> = { 7: "Última semana", 30: "Último mês", 90: "Últimos 3 meses", 365: "Último ano" };
/** Dia em que o site novo ficou online em museulourinha.org: nada antes disto conta. */
const LAUNCH = "2026-12-20";
const num = (n: number) => new Intl.NumberFormat("pt-PT").format(n);
const pct = (a: number, b: number) =>
  b
    ? `${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format((a / b) * 100)} %`
    : "—";

const countries = new Intl.DisplayNames(["pt-PT"], { type: "region" });
const countryName = (code: string) => {
  try {
    return code ? (countries.of(code.toUpperCase()) ?? code) : "Desconhecido";
  } catch {
    return code || "Desconhecido";
  }
};
const DEVICE: Record<string, string> = {
  desktop: "Computador",
  mobile: "Telemóvel",
  tablet: "Tablet",
};
const SCHOOL: Record<string, string> = {
  pendente: "Por tratar",
  confirmada: "Confirmadas",
  recusada: "Recusadas",
  cancelada: "Canceladas",
};

/** Página do site legível a partir do caminho (/pt/visitar → "Visitar · PT"). */
function pageLabel(path: string) {
  const m = path.match(/^\/(pt|en)(\/.*)?$/);
  if (!m) return path || "—";
  const rest = (m[2] ?? "/").replace(/\/$/, "") || "/";
  return {
    path: rest === "/" ? "Página inicial" : rest,
    lang: m[1]!.toUpperCase(),
  };
}

const BILHETEIRA =
  "startswith(requestPath, '/pt/bilheteira') or startswith(requestPath, '/en/bilheteira')";
const EN = "startswith(requestPath, '/en')";

export default async function EstatisticasPage({ searchParams }: Props) {
  await requirePerm("estatisticas");
  const { dias } = await searchParams;
  // Por omissão: desde o lançamento. Os outros períodos também nunca começam antes dele.
  const days = PERIODS.includes(Number(dias)) ? Number(dias) : null;
  const raw = defaultPeriod(days ?? 365);
  const period = days && raw.from > LAUNCH ? raw : { from: LAUNCH, to: raw.to };
  const on = analyticsConfigured();

  // No plano gratuito a Vercel só dá os últimos N dias: as visitas ficam nesse limite.
  let site = period;
  let total = await visitsCount(site);
  if (!total.ok && total.maxDays) {
    site = { from: addDays(period.to, -(total.maxDays - 1)), to: period.to };
    total = await visitsCount(site);
  }
  const clamped = site.from !== period.from;

  const [
    en,
    bilheteira,
    byDay,
    pages,
    country,
    referrer,
    device,
    browser,
    os,
    utm,
    sales,
    activity,
  ] = await Promise.all([
    visitsCount(site, EN),
    visitsCount(site, BILHETEIRA),
    visitsByDay(site),
    visitsBy("requestPath", site, 15),
    visitsBy("country", site, 12),
    visitsBy("referrerHostname", site, 12),
    visitsBy("deviceType", site, 5),
    visitsBy("browserName", site, 8),
    visitsBy("osName", site, 8),
    visitsBy("utmCampaign", site, 10),
    salesStats(period),
    activityStats(period),
  ]);

  const visitors = total.ok ? total.data.visitors : 0;
  const pageviews = total.ok ? total.data.pageviews : 0;
  const enVisitors = en.ok ? en.data.visitors : 0;
  const ticketVisitors = bilheteira.ok ? bilheteira.data.visitors : 0;
  const schoolTotal = activity.school.reduce((n, s) => n + s.requests, 0);
  const schoolStudents = activity.school.reduce((n, s) => n + s.students, 0);
  const maxDay = byDay.ok
    ? Math.max(1, ...byDay.data.map((d) => d.pageviews))
    : 1;

  return (
    <>
      <h1 className="bo-h1">Estatísticas</h1>
      <p className="bo-sub">
        {PERIODS.map((d) => (
          <span key={d}>
            {d === days ? (
              <strong>{PERIOD_LABEL[d]}</strong>
            ) : (
              <Link href={`/backoffice/estatisticas?dias=${d}`}>{PERIOD_LABEL[d]}</Link>
            )}
            {" · "}
          </span>
        ))}
        {days === null ? <strong>Desde o lançamento</strong> : <Link href="/backoffice/estatisticas">Desde o lançamento</Link>}
        <br />
        {dateLong(period.from)} a {dateLong(period.to)}
        {period.from === LAUNCH && " (o site novo está online desde 20/12/2026)"}
      </p>

      {!on && (
        <p className="bo-msg warn" style={{ marginBottom: 20 }}>
          As visitas ao site ainda não aparecem: falta ligar o Vercel Web
          Analytics a esta página (token da Vercel). Os números das visitas
          escolares já estão abaixo.
        </p>
      )}
      {on && total.ok && clamped && (
        <p className="bo-msg warn" style={{ marginBottom: 20 }}>
          As visitas ao site mostram só de {dateLong(site.from)} a{" "}
          {dateLong(site.to)}: o plano gratuito da Vercel guarda apenas os
          últimos {daysBetween(site)} dias. A bilheteira e as visitas escolares
          mostram o período todo.
        </p>
      )}
      {on && !total.ok && (
        <p className="bo-msg bad" style={{ marginBottom: 20 }}>
          {total.error}
        </p>
      )}

      <h2 className="bo-h2 bo-stats-title">Site</h2>
      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Visitantes</span>
          <strong>{total.ok ? num(visitors) : "—"}</strong>
        </div>
        <div className="bo-kpi">
          <span>Páginas vistas</span>
          <strong>{total.ok ? num(pageviews) : "—"}</strong>
        </div>
        <div className="bo-kpi">
          <span>Páginas por visitante</span>
          <strong>
            {total.ok && visitors
              ? new Intl.NumberFormat("pt-PT", {
                  maximumFractionDigits: 1,
                }).format(pageviews / visitors)
              : "—"}
          </strong>
        </div>
        <div className="bo-kpi">
          <span>Visitantes em inglês</span>
          <strong>{en.ok && total.ok ? pct(enVisitors, visitors) : "—"}</strong>
        </div>
      </div>

      {total.ok && (
        <>
          <div className="bo-section">
            <h2 className="bo-h2">Visitas por dia</h2>
            {byDay.ok ? (
              <>
                <div
                  aria-label="Páginas vistas por dia"
                  className="bo-bars"
                  role="img"
                >
                  {byDay.data.map((d) => (
                    <div
                      key={d.day}
                      style={{ height: `${(d.pageviews / maxDay) * 100}%` }}
                      title={`${dateLong(d.day)}: ${num(d.visitors)} visitantes, ${num(d.pageviews)} páginas`}
                    />
                  ))}
                </div>
                <div className="bo-bars-axis">
                  <span>{dateLong(site.from)}</span>
                  <span>{dateLong(site.to)}</span>
                </div>
              </>
            ) : (
              <Unavailable res={byDay} />
            )}
          </div>

          <div className="bo-grid2 bo-gap">
            <Ranking
              title="Páginas mais vistas"
              head="Página"
              res={pages}
              label={(k) => {
                const l = pageLabel(k);
                return typeof l === "string" ? (
                  l
                ) : (
                  <>
                    {l.path} <span className="bo-muted">· {l.lang}</span>
                  </>
                );
              }}
            />
            <Ranking
              title="Países"
              head="País"
              res={country}
              label={countryName}
            />
          </div>
          <div className="bo-grid2 bo-gap">
            <Ranking
              title="De onde vêm"
              head="Origem"
              res={referrer}
              label={(k) =>
                k || (
                  <span className="bo-muted">
                    Direto (link, favorito ou app)
                  </span>
                )
              }
              note="Sites que trouxeram visitantes: Google, Instagram, Facebook, etc."
            />
            <Ranking
              title="Dispositivo"
              head="Tipo"
              res={device}
              label={(k) => DEVICE[k] ?? (k || "Desconhecido")}
            />
          </div>
          <div className="bo-grid2 bo-gap">
            <Ranking
              title="Browser"
              head="Browser"
              res={browser}
              label={(k) => k || "Desconhecido"}
            />
            <Ranking
              title="Sistema operativo"
              head="Sistema"
              res={os}
              label={(k) => k || "Desconhecido"}
            />
          </div>
          {/* Campanhas (UTM) só existem com o add-on Web Analytics Plus da Vercel. */}
          {utm.ok && (
            <Ranking
              title="Campanhas"
              head="Campanha (utm_campaign)"
              res={utm}
              label={(k) => k || <span className="bo-muted">Sem campanha</span>}
              note="Links partilhados com ?utm_campaign=nome (newsletter, cartaz, publicação paga…) aparecem aqui."
            />
          )}
        </>
      )}

      {SITE_V2 && (
        <>
          <h2 className="bo-h2 bo-stats-title">Bilheteira</h2>
          <div className="bo-kpis">
            <div className="bo-kpi">
              <span>Receita</span>
              <strong>{eur(sales.totals.revenue)}</strong>
            </div>
            <div className="bo-kpi">
              <span>Encomendas pagas</span>
              <strong>{num(sales.totals.orders)}</strong>
            </div>
            <div className="bo-kpi">
              <span>Bilhetes (pessoas)</span>
              <strong>{num(sales.totals.seats)}</strong>
            </div>
            <div className="bo-kpi">
              <span>Entradas registadas</span>
              <strong>{num(activity.checkins)}</strong>
            </div>
          </div>

          <div className="bo-grid2 bo-gap">
            <div className="bo-section">
              <h2 className="bo-h2">Do site à compra</h2>
              <table className="bo-table">
                <tbody>
                  <tr>
                    <td>Visitantes do site</td>
                    <td className="num">{total.ok ? num(visitors) : "—"}</td>
                    <td className="num bo-muted" />
                  </tr>
                  <tr>
                    <td>Visitantes que abriram a Bilheteira</td>
                    <td className="num">
                      {bilheteira.ok ? num(ticketVisitors) : "—"}
                    </td>
                    <td className="num bo-muted">
                      {bilheteira.ok && total.ok
                        ? pct(ticketVisitors, visitors)
                        : ""}
                    </td>
                  </tr>
                  <tr>
                    <td>Encomendas iniciadas</td>
                    <td className="num">{num(activity.ordersCreated.all)}</td>
                    <td className="num bo-muted">
                      {bilheteira.ok
                        ? pct(activity.ordersCreated.all, ticketVisitors)
                        : ""}
                    </td>
                  </tr>
                  <tr>
                    <td>Encomendas pagas</td>
                    <td className="num">{num(activity.ordersCreated.paid)}</td>
                    <td className="num bo-muted">
                      {pct(
                        activity.ordersCreated.paid,
                        activity.ordersCreated.all,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="bo-muted bo-stats-note">
                A percentagem compara cada passo com o anterior.
              </p>
            </div>
            <div className="bo-section">
              <h2 className="bo-h2">Por visita</h2>
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Visita</th>
                    <th className="num">Pessoas</th>
                    <th className="num">Receita</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.byProduct.map((p) => (
                    <tr key={p.product}>
                      <td>{p.name}</td>
                      <td className="num">{num(p.seats)}</td>
                      <td className="num">{eur(p.revenue)}</td>
                    </tr>
                  ))}
                  {!sales.byProduct.length && (
                    <tr>
                      <td className="bo-muted" colSpan={3}>
                        Sem vendas neste período.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {activity.byLocale.length > 0 && (
                <p className="bo-muted bo-stats-note">
                  Compras feitas no site em{" "}
                  {activity.byLocale
                    .sort((a, b) => b.orders - a.orders)
                    .map((l) => `${l.locale.toUpperCase()}: ${num(l.orders)}`)
                    .join(" · ")}
                  .
                </p>
              )}
              <p className="bo-stats-note">
                <Link href={`/backoffice/bilheteira?dias=${days}`}>
                  Ver vendas em pormenor →
                </Link>
              </p>
            </div>
          </div>
        </>
      )}

      <h2 className="bo-h2 bo-stats-title">Visitas escolares</h2>
      <div className="bo-kpis">
        <div className="bo-kpi">
          <span>Pedidos recebidos</span>
          <strong>{num(schoolTotal)}</strong>
        </div>
        <div className="bo-kpi">
          <span>Alunos (nos pedidos)</span>
          <strong>{num(schoolStudents)}</strong>
        </div>
        {(["confirmada", "pendente"] as const).map((s) => (
          <Link key={s} className="bo-kpi" href="/backoffice/visitas-escolares">
            <span>{SCHOOL[s]}</span>
            <strong>
              {num(activity.school.find((r) => r.status === s)?.requests ?? 0)}
            </strong>
          </Link>
        ))}
      </div>

      <p className="bo-muted bo-stats-note">
        As visitas ao site vêm do Vercel Web Analytics, sem cookies, e não
        contam o backoffice nem os browsers onde alguém da equipa já entrou no
        backoffice. Os números podem demorar alguns minutos a
        atualizar. No plano gratuito da Vercel só há dados do último mês.
      </p>
    </>
  );
}

function daysBetween(r: { from: string; to: string }) {
  return Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86400000) + 1;
}

function Unavailable({ res }: { res: Result<unknown> }) {
  return <p className="bo-muted">{res.ok ? "Sem dados." : res.error}</p>;
}

/** Tabela "top N" com barra de proporção por linha. */
function Ranking({
  title,
  head,
  res,
  label,
  note,
}: {
  title: string;
  head: string;
  res: Result<Row[]>;
  label: (key: string) => React.ReactNode;
  note?: string;
}) {
  const rows = res.ok ? res.data : [];
  const total = rows.reduce((n, r) => n + r.visitors, 0);
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <div className="bo-section">
      <h2 className="bo-h2">{title}</h2>
      {note && (
        <p
          className="bo-muted bo-stats-note"
          style={{ marginTop: 0, marginBottom: 10 }}
        >
          {note}
        </p>
      )}
      {!res.ok || !rows.length ? (
        <Unavailable res={res} />
      ) : (
        <table className="bo-table bo-rank">
          <thead>
            <tr>
              <th>{head}</th>
              <th className="num">Visitantes</th>
              <th className="num">%</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key || "—"}>
                <td>
                  <span
                    className="bo-rank-bar"
                    style={{ width: `${(r.visitors / max) * 100}%` }}
                    aria-hidden
                  />
                  <span className="bo-rank-label">{label(r.key)}</span>
                </td>
                <td className="num">{num(r.visitors)}</td>
                <td className="num bo-muted">{pct(r.visitors, total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
