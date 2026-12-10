"use server";

import { and, gte, lte, ne, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { lowTideWindows, type LowTideWindow } from "@/lib/tides";
import { outlookConfigured, outlookEvents, type OutlookEvent } from "@/lib/outlook";
import { weatherForecast, type DayWeather } from "@/lib/weather";

export type CalendarItem =
  | { kind: "visit"; id: string; title: string; time: string; status: string; activity: string; students: number }
  | { kind: "pre"; id: string; title: string; activity: string; students: number }
  | { kind: "outlook"; id: string; title: string; time: string | null; location: string | null };

/** `weather` só existe nos próximos 16 dias (previsão do Open-Meteo). */
export type CalendarDay = { date: string; tides: LowTideWindow[]; weather: DayWeather | null; items: CalendarItem[] };
export type CalendarMonth = { month: string; days: CalendarDay[]; outlook: "on" | "off" | "error" };

/**
 * Um mês do calendário do backoffice: visitas escolares, pré-reservas,
 * eventos do Outlook (se ligado), janelas de maré baixa e previsão do tempo de cada dia.
 */
export async function loadCalendarMonth(month: string): Promise<CalendarMonth> {
  await requireStaff();
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Mês inválido");
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${String(last).padStart(2, "0")}`;
  const db = getDb();

  const [visits, pres, outlook, weather] = await Promise.all([
    db
      .select()
      .from(schoolVisits)
      .where(and(gte(schoolVisits.visitDate, from), lte(schoolVisits.visitDate, to), ne(schoolVisits.status, "recusada"), ne(schoolVisits.status, "cancelada"))),
    db
      .select()
      .from(schoolPrebookings)
      .where(and(gte(schoolPrebookings.visitDate, from), lte(schoolPrebookings.visitDate, to), eq(schoolPrebookings.status, "enviada"))),
    outlookConfigured()
      ? outlookEvents(from, to).then(
          (e): OutlookEvent[] | null => e,
          (err) => {
            console.error("[calendário] Outlook falhou", err);
            return null;
          },
        )
      : Promise.resolve([] as OutlookEvent[]),
    weatherForecast(),
  ]);

  const days: CalendarDay[] = [];
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const items: CalendarItem[] = [
      ...(outlook ?? [])
        .filter((e) => e.date === date)
        .map((e) => ({ kind: "outlook" as const, id: e.id, title: e.subject, time: e.allDay ? null : `${e.start}–${e.end}`, location: e.location })),
      ...visits
        .filter((v) => v.visitDate === date)
        .map((v) => ({ kind: "visit" as const, id: v.id, title: v.schoolName, time: `${v.arrival}–${v.endTime}`, status: v.status, activity: v.activity, students: v.students })),
      ...pres
        .filter((p) => p.visitDate === date)
        .map((p) => ({ kind: "pre" as const, id: p.id, title: p.email, activity: p.activity, students: p.students })),
    ];
    items.sort((a, b) => ("time" in a && a.time ? a.time : "99").localeCompare("time" in b && b.time ? b.time : "99"));
    days.push({ date, tides: lowTideWindows(date), weather: weather[date] ?? null, items });
  }
  return { month, days, outlook: !outlookConfigured() ? "off" : outlook ? "on" : "error" };
}
