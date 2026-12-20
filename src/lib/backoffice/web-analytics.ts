/**
 * Leitura do Vercel Web Analytics (API de consulta) para a página Estatísticas do
 * backoffice. Só servidor: o token nunca chega ao browser.
 *
 * Variáveis de ambiente:
 * - VERCEL_ANALYTICS_TOKEN: token de acesso da Vercel (obrigatório)
 * - VERCEL_ANALYTICS_PROJECT / VERCEL_ANALYTICS_TEAM: opcionais (por omissão, o projeto museu-lourinha da equipa do Museu)
 *
 * Limites do plano: no Hobby só há o último mês de dados; no Pro, 12 meses.
 */

const API = "https://api.vercel.com/v1/query/web-analytics";
const PROJECT =
  process.env.VERCEL_ANALYTICS_PROJECT ?? "prj_vcfLSmbVfA9mwiEoO7pS1zqK2cPh";
const TEAM =
  process.env.VERCEL_ANALYTICS_TEAM ?? "team_UOu7smsxEATE3oPq6iuCieEU";

export type Range = { from: string; to: string };
export type Visits = { pageviews: number; visitors: number };
export type Row = Visits & { key: string };
export type Result<T> =
  | { ok: true; data: T }
  /** maxDays: o plano só dá acesso aos últimos N dias (ex.: Hobby = 31). */
  | { ok: false; error: string; maxDays?: number };

export const analyticsConfigured = () =>
  Boolean(process.env.VERCEL_ANALYTICS_TOKEN);

/** Mensagem legível para os erros da API. */
function explain(status: number, body: string) {
  if (body.includes("web_analytics_not_enabled"))
    return "O Web Analytics ainda não está ligado na Vercel (projeto → Analytics → Enable).";
  if (status === 401 || status === 403)
    return "O token da Vercel não é válido ou não tem acesso a este projeto.";
  if (status === 402)
    return "Este dado não está incluído no plano atual da Vercel.";
  if (status === 400 && /latest \d+ days|range|retention|window/i.test(body))
    return "O plano atual da Vercel não guarda dados para um período tão longo.";
  return `A Vercel respondeu com erro ${status}.`;
}

async function query<T>(
  path: string,
  params: Record<string, string | undefined>,
): Promise<Result<T>> {
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  if (!token)
    return { ok: false, error: "Falta configurar o token da Vercel." };
  const qs = new URLSearchParams({ projectId: PROJECT, teamId: TEAM });
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  try {
    const res = await fetch(`${API}/${path}?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      // Os números mudam devagar: 10 minutos de cache poupam pedidos à API.
      next: { revalidate: 600 },
    });
    const text = await res.text();
    if (!res.ok) {
      const max = text.match(/latest (\d+) days/);
      return {
        ok: false,
        error: explain(res.status, text),
        maxDays: max ? Number(max[1]) : undefined,
      };
    }
    return { ok: true, data: (JSON.parse(text) as { data: T }).data };
  } catch {
    return { ok: false, error: "Não foi possível contactar a Vercel." };
  }
}

/** Visitas e visitantes no período (opcionalmente filtrados, ex.: só páginas da bilheteira). */
export function visitsCount(r: Range, filter?: string) {
  return query<Visits>("visits/count", { since: r.from, until: r.to, filter });
}

/** Visitas por dia (com zeros nos dias sem visitas). */
export async function visitsByDay(
  r: Range,
): Promise<Result<(Visits & { day: string })[]>> {
  const res = await query<(Visits & { timestamp: string })[]>(
    "visits/aggregate",
    { since: r.from, until: r.to, by: "day", limit: "100" },
  );
  if (!res.ok) return res;
  const map = new Map(res.data.map((d) => [d.timestamp.slice(0, 10), d]));
  const out: (Visits & { day: string })[] = [];
  for (let d = r.from; d <= r.to; d = nextDay(d)) {
    const v = map.get(d);
    out.push({
      day: d,
      pageviews: v?.pageviews ?? 0,
      visitors: v?.visitors ?? 0,
    });
  }
  return { ok: true, data: out };
}

export type Dimension =
  | "requestPath"
  | "country"
  | "referrerHostname"
  | "deviceType"
  | "browserName"
  | "osName"
  | "utmSource"
  | "utmCampaign";

/** Visitas agrupadas por uma dimensão (páginas, países, origem, …), da maior para a menor. */
export async function visitsBy(
  dim: Dimension,
  r: Range,
  limit = 10,
): Promise<Result<Row[]>> {
  const res = await query<(Visits & Record<string, string | number | null>)[]>(
    "visits/aggregate",
    {
      since: r.from,
      // Nos agrupamentos por dimensão a API lê "until" (só data) como 01:00 desse dia, e o
      // último dia ficava de fora; com o dia seguinte entra inteiro.
      until: nextDay(r.to),
      by: dim,
      limit: String(limit),
    },
  );
  if (!res.ok) return res;
  const rows = res.data
    .map((d) => ({
      key: String(d[dim] ?? ""),
      pageviews: d.pageviews,
      visitors: d.visitors,
    }))
    .sort((a, b) => b.visitors - a.visitors);
  return { ok: true, data: rows };
}

function nextDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
