/**
 * Calendário Outlook (Microsoft 365) via Microsoft Graph, com uma app registada
 * no Entra ID do Museu (permissão de aplicação Calendars.ReadWrite, limitada à
 * caixa do calendário por uma application access policy).
 *
 * Variáveis: MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET e MS_CALENDAR_USER
 * (ex.: visitasml@museulourinha.org). Sem elas, o calendário do backoffice
 * mostra só os dados do site.
 */

export type OutlookEvent = { id: string; subject: string; date: string; start: string | null; end: string | null; allDay: boolean; location: string | null };

export const outlookConfigured = () =>
  Boolean(process.env.MS_TENANT_ID && process.env.MS_CLIENT_ID && process.env.MS_CLIENT_SECRET && process.env.MS_CALENDAR_USER);

let token: { value: string; exp: number } | null = null;

async function graphToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60000) return token.value;
  const res = await fetch(`https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.MS_CLIENT_ID!,
      client_secret: process.env.MS_CLIENT_SECRET!,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Microsoft login ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}

type GraphEvent = {
  id: string;
  subject: string | null;
  isAllDay: boolean;
  start: { dateTime: string };
  end: { dateTime: string };
  location?: { displayName?: string | null };
  isCancelled?: boolean;
};

/** Eventos entre duas datas (AAAA-MM-DD, inclusive), em hora de Lisboa. */
export async function outlookEvents(from: string, to: string): Promise<OutlookEvent[]> {
  const auth = await graphToken();
  const user = encodeURIComponent(process.env.MS_CALENDAR_USER!);
  const [y, m, d] = to.split("-").map(Number);
  const endExclusive = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  let url: string | null =
    `https://graph.microsoft.com/v1.0/users/${user}/calendarView?startDateTime=${from}T00:00:00&endDateTime=${endExclusive}T00:00:00` +
    `&$select=id,subject,isAllDay,start,end,location,isCancelled&$orderby=start/dateTime&$top=250`;
  const out: OutlookEvent[] = [];
  while (url) {
    const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${auth}`, Prefer: 'outlook.timezone="Europe/Lisbon"' }, cache: "no-store" });
    if (!res.ok) throw new Error(`Microsoft Graph ${res.status}`);
    const j = (await res.json()) as { value: GraphEvent[]; "@odata.nextLink"?: string };
    for (const e of j.value) {
      if (e.isCancelled) continue;
      out.push({
        id: e.id,
        subject: e.subject || "(sem título)",
        date: e.start.dateTime.slice(0, 10),
        start: e.isAllDay ? null : e.start.dateTime.slice(11, 16),
        end: e.isAllDay ? null : e.end.dateTime.slice(11, 16),
        allDay: e.isAllDay,
        location: e.location?.displayName || null,
      });
    }
    url = j["@odata.nextLink"] ?? null;
  }
  return out;
}
