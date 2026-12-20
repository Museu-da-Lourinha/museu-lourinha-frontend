"use server";

import { and, count, gte, inArray, lte, ne } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { prebookingNotes, schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { lowTideWindows, type LowTideWindow } from "@/lib/tides";
import { externalCalendar, type ExternalEvent } from "@/lib/external-calendar";
import { portugueseHolidays } from "@/lib/holidays";
import { weatherForecast, type DayWeather } from "@/lib/weather";

export type CalendarItem =
  | { kind: "visit"; id: string; title: string; time: string; status: string; activity: string; students: number }
  | { kind: "pre"; id: string; group: boolean; title: string; activity: string | null; students: number; notes: number }
  | { kind: "ext"; id: string; title: string; time: string | null; location: string | null }
  | { kind: "holiday"; id: string; title: string };

/** `weather` só existe nos próximos 16 dias (previsão do Open-Meteo). */
export type CalendarDay = { date: string; tides: LowTideWindow[]; weather: DayWeather | null; items: CalendarItem[] };
export type CalendarMonth = {
  month: string;
  days: CalendarDay[];
  /** Calendário externo (Google Calendar ou Outlook): nome e estado. */
  external: { name: string | null; status: "on" | "off" | "error" };
};

/**
 * Um mês do calendário do backoffice: visitas escolares, pré-reservas,
 * feriados, eventos do calendário externo (Google ou Outlook, se ligado), janelas de maré baixa e previsão do tempo de cada dia.
 */
export async function loadCalendarMonth(month: string): Promise<CalendarMonth> {
  await requirePerm("visitas");
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Mês inválido");
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${String(last).padStart(2, "0")}`;
  const db = getDb();
  const ext = externalCalendar();
  const holidays = portugueseHolidays(y);

  const [visits, pres, external, weather] = await Promise.all([
    db
      .select()
      .from(schoolVisits)
      .where(and(gte(schoolVisits.visitDate, from), lte(schoolVisits.visitDate, to), ne(schoolVisits.status, "recusada"), ne(schoolVisits.status, "cancelada"))),
    db
      .select()
      .from(schoolPrebookings)
      .where(and(gte(schoolPrebookings.visitDate, from), lte(schoolPrebookings.visitDate, to), inArray(schoolPrebookings.status, ["enviada", "marcada"]))),
    ext
      ? ext.events(from, to).then(
          (e): ExternalEvent[] | null => e,
          (err) => {
            console.error(`[calendário] ${ext.name} falhou`, err);
            return null;
          },
        )
      : Promise.resolve([] as ExternalEvent[]),
    weatherForecast(),
  ]);

  // Nº de notas de cada pré-reserva do mês.
  const noteCount = new Map<string, number>();
  if (pres.length) {
    const rows = await db
      .select({ id: prebookingNotes.prebookingId, n: count() })
      .from(prebookingNotes)
      .where(inArray(prebookingNotes.prebookingId, pres.map((p) => p.id)))
      .groupBy(prebookingNotes.prebookingId);
    for (const r of rows) noteCount.set(r.id, Number(r.n));
  }

  const days: CalendarDay[] = [];
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const items: CalendarItem[] = [
      ...holidays.filter(([h]) => h === date).map(([h, name]) => ({ kind: "holiday" as const, id: h, title: name })),
      ...(external ?? [])
        .filter((e) => e.date === date)
        .map((e) => ({ kind: "ext" as const, id: e.id, title: e.subject, time: e.allDay ? null : `${e.start}–${e.end}`, location: e.location })),
      ...visits
        .filter((v) => v.visitDate === date)
        .map((v) => ({ kind: "visit" as const, id: v.id, title: v.schoolName, time: `${v.arrival}–${v.endTime}`, status: v.status, activity: v.activity, students: v.students })),
      ...pres
        .filter((p) => p.visitDate === date)
        .map((p) => ({
          kind: "pre" as const,
          id: p.id,
          group: p.kind === "grupo",
          title: p.kind === "grupo" ? `Grupo · ${p.email}` : (p.schoolName ?? p.email),
          activity: p.activity,
          students: p.students,
          notes: noteCount.get(p.id) ?? 0,
        })),
    ];
    // Feriados primeiro, depois por hora; sem hora (dia inteiro, pré-reservas) no fim.
    const key = (i: CalendarItem) => (i.kind === "holiday" ? "00" : "time" in i && i.time ? i.time : "99");
    items.sort((a, b) => key(a).localeCompare(key(b)));
    days.push({ date, tides: lowTideWindows(date), weather: weather[date] ?? null, items });
  }
  return { month, days, external: { name: ext?.name ?? null, status: !ext ? "off" : external ? "on" : "error" } };
}
