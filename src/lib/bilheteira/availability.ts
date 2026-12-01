import type { Product, Session } from "@/data/bilheteira";
import { easterSunday } from "@/lib/museum-hours";

/**
 * Datas e sessões em que um produto se pode reservar. Funciona com datas ISO
 * (`YYYY-MM-DD`) no calendário de Lisboa, para dar o mesmo resultado no
 * servidor e no browser.
 *
 * Regras (as do Regiondo, ver src/data/bilheteira.ts):
 * - dias da semana do produto (`weekdays`);
 * - o Museu encerra a 1 jan, 1 mai, 25 dez e no domingo de Páscoa;
 * - datas/sessões fechadas no backoffice (`product.closures`);
 * - antecedência mínima (`leadDays`); no próprio dia, só sessões que ainda não
 *   começaram — ou, nas janelas (10:00–13:00), até 30 min antes do fim (última entrada).
 */

export type IsoDate = string;

/** Hoje e a hora atual em Lisboa. */
export function lisbonToday(now: Date = new Date()): { date: IsoDate; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, minutes: +get("hour") * 60 + +get("minute") };
}

export function parseIso(d: IsoDate): { y: number; m: number; day: number } {
  const [y, m, day] = d.split("-").map(Number);
  return { y, m: m - 1, day };
}

export function toIso(y: number, m: number, day: number): IsoDate {
  const dt = new Date(Date.UTC(y, m, day));
  return dt.toISOString().slice(0, 10);
}

export function addDays(d: IsoDate, n: number): IsoDate {
  const { y, m, day } = parseIso(d);
  return toIso(y, m, day + n);
}

/** 0 = domingo, como Date#getDay. */
export function weekday(d: IsoDate): number {
  const { y, m, day } = parseIso(d);
  return new Date(Date.UTC(y, m, day)).getUTCDay();
}

export function isMuseumHoliday(d: IsoDate): boolean {
  const { y, m, day } = parseIso(d);
  const [em, ed] = easterSunday(y);
  return (m === 0 && day === 1) || (m === 4 && day === 1) || (m === 11 && day === 25) || (m === em && day === ed);
}

/** Última entrada: 30 min antes do fecho (como em museum-hours). */
const LAST_ENTRY_MIN = 30;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Sessões ainda reserváveis nessa data (vazio = dia indisponível). */
export function sessionsOn(product: Product, d: IsoDate, now: Date = new Date()): Session[] {
  const today = lisbonToday(now);
  if (d < addDays(today.date, product.leadDays)) return [];
  if (!product.weekdays.includes(weekday(d)) || isMuseumHoliday(d)) return [];
  const closed = (product.closures ?? []).filter((c) => c.date === d);
  if (closed.some((c) => !c.sessionStart)) return [];
  const open = product.sessions.filter((s) => !closed.some((c) => c.sessionStart === s.start));
  if (d === today.date)
    return open.filter((s) =>
      s.end ? toMinutes(s.end) - LAST_ENTRY_MIN > today.minutes : toMinutes(s.start) > today.minutes,
    );
  return open;
}

export function isBookable(product: Product, d: IsoDate, now: Date = new Date()): boolean {
  return sessionsOn(product, d, now).length > 0;
}

/** Primeira data reservável a partir de hoje (procura até um ano). */
export function firstBookableDate(product: Product, now: Date = new Date()): IsoDate | null {
  let d = lisbonToday(now).date;
  for (let i = 0; i < 366; i++, d = addDays(d, 1)) if (isBookable(product, d, now)) return d;
  return null;
}

/** Até quando se vende (o Regiondo abre a agenda com ~2 meses; aqui, 12 meses). */
export const BOOKING_HORIZON_DAYS = 365;

export function sessionLabel(s: Session, locale: string): string {
  const f = (x: string) => {
    if (locale !== "en") return x.replace(":", "h");
    const [h, m] = x.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  };
  return s.end ? `${f(s.start)} – ${f(s.end)}` : f(s.start);
}
