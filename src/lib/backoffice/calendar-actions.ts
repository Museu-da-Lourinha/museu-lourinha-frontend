"use server";

import { and, asc, gte, inArray, lte, ne, or } from "drizzle-orm";
import { requirePerm } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { schoolNotes, schoolPrebookings, schoolVisits } from "@/lib/db/schema";
import { dateTime } from "@/lib/backoffice/format";
import { lowTideWindows, type LowTideWindow } from "@/lib/tides";
import { externalCalendar, type ExternalEvent } from "@/lib/external-calendar";
import { portugueseHolidays } from "@/lib/holidays";
import { weatherForecast, type DayWeather } from "@/lib/weather";
import { STATUS_LABEL } from "@/lib/school-visits";

/** Linhas (rótulo, valor) do popup que aparece ao passar o rato numa marcação do calendário. */
export type CalendarDetails = [string, string][];

export type CalendarItem = (
  | { kind: "visit"; id: string; title: string; time: string; status: string; activity: string; students: number }
  | { kind: "pre"; id: string; group: boolean; title: string; activity: string | null; students: number; notes: string | null }
  | { kind: "ext"; id: string; title: string; time: string | null; location: string | null }
  | { kind: "holiday"; id: string; title: string }
) & { details: CalendarDetails };

/** Tira as linhas sem valor. */
const rows = (r: [string, string | number | null | undefined | false][]): CalendarDetails =>
  r.filter((x): x is [string, string | number] => x[1] !== null && x[1] !== undefined && x[1] !== false && x[1] !== "").map(([k, v]) => [k, String(v)]);

const PRE_STATUS: Record<string, string> = { enviada: "À espera do formulário da escola", marcada: "Marcada" };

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

  // Notas internas das visitas e pré-reservas do mês (por ordem cronológica).
  const notes =
    visits.length || pres.length
      ? await db
          .select()
          .from(schoolNotes)
          .where(
            or(
              visits.length ? inArray(schoolNotes.visitId, visits.map((v) => v.id)) : undefined,
              pres.length ? inArray(schoolNotes.prebookingId, pres.map((p) => p.id)) : undefined,
            ),
          )
          .orderBy(asc(schoolNotes.createdAt))
      : [];
  const notesOf = (key: "visitId" | "prebookingId", id: string) => notes.filter((n) => n[key] === id);
  const notesText = (ns: typeof notes) => ns.map((n) => `${dateTime(n.createdAt)} · ${n.authorName}: ${n.body}`).join("\n") || null;

  const days: CalendarDay[] = [];
  for (let d = 1; d <= last; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const items: CalendarItem[] = [
      ...holidays
        .filter(([h]) => h === date)
        .map(([h, name]) => ({ kind: "holiday" as const, id: h, title: name, details: rows([["Feriado nacional", name]]) })),
      ...(external ?? [])
        .filter((e) => e.date === date)
        .map((e) => ({
          kind: "ext" as const,
          id: e.id,
          title: e.subject,
          time: e.allDay ? null : `${e.start}–${e.end}`,
          location: e.location,
          details: rows([
            ["Hora", e.allDay ? "Dia inteiro" : `${e.start}–${e.end}`],
            ["Local", e.location],
          ]),
        })),
      ...visits
        .filter((v) => v.visitDate === date)
        .map((v) => ({
          kind: "visit" as const,
          id: v.id,
          title: v.schoolName,
          time: `${v.arrival}–${v.endTime}`,
          status: v.status,
          activity: v.activity,
          students: v.students,
          details: rows([
            ["Estado", `${STATUS_LABEL[v.status] ?? v.status}${v.paidAt ? " · pago" : ""}`],
            ["Hora", `${v.arrival}–${v.endTime}`],
            ["Atividade", v.activity],
            ["Ano", v.schoolYear],
            ["Alunos", `${v.students}${v.companions ? ` + ${v.companions} acompanhantes` : ""}`],
            ["Professor", v.teacher],
            ["Telemóvel", v.mobile],
            ["Email", v.email],
            ["Notas", notesText(notesOf("visitId", v.id))],
          ]),
        })),
      ...pres
        .filter((p) => p.visitDate === date)
        .map((p) => ({
          kind: "pre" as const,
          id: p.id,
          group: p.kind === "grupo",
          title: p.kind === "grupo" ? `Grupo · ${p.email}` : (p.schoolName ?? p.email),
          activity: p.activity,
          students: p.students,
          notes: notesOf("prebookingId", p.id).at(-1)?.body ?? null,
          details: rows([
            ["Estado", PRE_STATUS[p.status] ?? p.status],
            ["Atividade", p.activity],
            [p.kind === "grupo" ? "Pessoas" : "Alunos", p.students],
            ["Email", p.email],
            ["Telefone", p.phone],
            ["Notas", notesText(notesOf("prebookingId", p.id))],
          ]),
        })),
    ];
    // Feriados primeiro, depois por hora; sem hora (dia inteiro, pré-reservas) no fim.
    const key = (i: CalendarItem) => (i.kind === "holiday" ? "00" : "time" in i && i.time ? i.time : "99");
    items.sort((a, b) => key(a).localeCompare(key(b)));
    days.push({ date, tides: lowTideWindows(date), weather: weather[date] ?? null, items });
  }
  return { month, days, external: { name: ext?.name ?? null, status: !ext ? "off" : external ? "on" : "error" } };
}
