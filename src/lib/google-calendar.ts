import { createSign } from "node:crypto";
import type { ExternalEvent } from "@/lib/external-calendar";

/**
 * Google Calendar (só leitura) através de uma conta de serviço do Google Cloud.
 * Funciona com uma conta Gmail normal: o dono do calendário partilha-o com o email
 * da conta de serviço ("Ver todos os detalhes do evento").
 *
 * Variáveis:
 * - GOOGLE_SERVICE_ACCOUNT_JSON: o ficheiro JSON da chave da conta de serviço, inteiro;
 * - GOOGLE_CALENDAR_ID: o ID do calendário (para o calendário principal, o próprio Gmail).
 */

export const googleConfigured = () => Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_CALENDAR_ID);

let token: { value: string; exp: number } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function googleToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60000) return token.value;
  const key = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/calendar.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(key.private_key.replace(/\\n/g, "\n"));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(sig)}`,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google login ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}

type GoogleEvent = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
};

const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Horas das marés ("MA 07:29h MB 14:01h"): uma por dia no calendário do Museu, não interessam ao backoffice. */
const TIDES = /^\s*M[AB]\s*\d{1,2}\s*[:hH]\s*\d{2}/;

/** Eventos entre duas datas (AAAA-MM-DD, inclusive), em hora de Lisboa. */
export async function googleEvents(from: string, to: string): Promise<ExternalEvent[]> {
  const auth = await googleToken();
  const cal = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID!);
  // Margem de um dia de cada lado (fuso horário); depois filtra-se pela data de Lisboa.
  const base =
    `https://www.googleapis.com/calendar/v3/calendars/${cal}/events?singleEvents=true&orderBy=startTime&maxResults=250` +
    `&timeZone=Europe%2FLisbon&timeMin=${addDays(from, -1)}T00:00:00Z&timeMax=${addDays(to, 2)}T00:00:00Z`;
  const out: ExternalEvent[] = [];
  let page: string | undefined;
  do {
    const res: Response = await fetch(page ? `${base}&pageToken=${encodeURIComponent(page)}` : base, {
      headers: { Authorization: `Bearer ${auth}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Google Calendar ${res.status}`);
    const j = (await res.json()) as { items?: GoogleEvent[]; nextPageToken?: string };
    for (const e of j.items ?? []) {
      if (e.status === "cancelled") continue;
      const subject = e.summary || "(sem título)";
      if (TIDES.test(subject)) continue;
      const location = e.location || null;
      if (e.start.date) {
        // Dia inteiro: aparece em todos os dias (o fim é exclusivo).
        for (let d = e.start.date; d < (e.end.date ?? addDays(e.start.date, 1)); d = addDays(d, 1)) {
          if (d >= from && d <= to) out.push({ id: `${e.id}:${d}`, subject, date: d, start: null, end: null, allDay: true, location });
        }
      } else if (e.start.dateTime) {
        const date = e.start.dateTime.slice(0, 10);
        if (date < from || date > to) continue;
        out.push({ id: e.id, subject, date, start: e.start.dateTime.slice(11, 16), end: e.end.dateTime?.slice(11, 16) ?? null, allDay: false, location });
      }
    }
    page = j.nextPageToken;
  } while (page);
  return out;
}
