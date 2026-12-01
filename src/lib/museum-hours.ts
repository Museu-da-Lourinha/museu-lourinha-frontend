/**
 * Estado "Aberto agora / Encerrado" do Museu, em hora de Lisboa.
 * Porta 1:1 de `museumStatus()` do protótipo (site.js).
 *
 * - Setembro a junho: terça a domingo, 10h00–13h00 e 14h00–18h00 (encerra à segunda).
 * - Julho e agosto: todos os dias, 10h00–13h00 e 14h30–18h30.
 * - Encerra a 1 jan, 1 mai, 25 dez e no domingo de Páscoa.
 */

/** Horário (horas decimais). Fonte única para o estado "Aberto agora" e para os dados estruturados (JSON-LD). */
export const SCHEDULE = {
  am: [10, 13],
  /** Setembro a junho, terça a domingo. */
  regular: { pm: [14, 18], closedWeekday: 1 },
  /** Julho e agosto (meses 6 e 7), todos os dias. */
  summer: { months: [6, 7], pm: [14.5, 18.5] },
  /** Feriados fixos [mês 0-11, dia]; o domingo de Páscoa calcula-se com easterSunday(). */
  holidays: [
    [0, 1],
    [4, 1],
    [11, 25],
  ],
} as const;

export type MuseumStatus = {
  open: boolean;
  title: string;
  sub: string;
  hours: string;
  summer: boolean;
};

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). Devolve [mês 0-11, dia]. */
export function easterSunday(y: number): [number, number] {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31),
    da = ((h + l - 7 * m + 114) % 31) + 1;
  return [mo - 1, da];
}

/** Data/hora atual "vista" em Lisboa. */
export function lisbonNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Lisbon" }));
}

const LABELS = {
  pt: () => ({
    hol: "Encerrado (feriado)",
    cl: "Encerrado hoje",
    tom: "Reabre amanhã às 10h00",
    now: "Aberto agora",
    until: (x: string) => "Até às " + x,
    re: (x: string) => "reabre às " + x,
    last: "última entrada 30 min antes",
    opens: "Abre hoje às 10h00",
    reat: (x: string) => "Reabre às " + x,
    lunch: "Pausa de almoço",
    clt: "Encerrado por hoje",
    tue: "Reabre terça-feira às 10h00",
  }),
  en: (f: (x: number) => string) => ({
    hol: "Closed (public holiday)",
    cl: "Closed today",
    tom: "Reopens tomorrow at " + f(10),
    now: "Open now",
    until: (x: string) => "Until " + x,
    re: (x: string) => "reopens at " + x,
    last: "last entry 30 min before",
    opens: "Opens today at " + f(10),
    reat: (x: string) => "Reopens at " + x,
    lunch: "Lunch break",
    clt: "Closed for today",
    tue: "Reopens Tuesday at " + f(10),
  }),
};

/** Formata uma hora decimal: PT `14h30`, EN `2:30 pm`. */
export function formatHour(x: number, locale: string): string {
  const hh = Math.floor(x),
    mm = Math.round((x - hh) * 60);
  if (locale === "en") {
    const H = hh % 12 || 12;
    return H + ":" + String(mm).padStart(2, "0") + (hh < 12 ? " am" : " pm");
  }
  return String(hh).padStart(2, "0") + "h" + String(mm).padStart(2, "0");
}

export function museumStatus(locale: string, now: Date = lisbonNow()): MuseumStatus {
  const d = now.getDay(),
    m = now.getMonth(),
    day = now.getDate(),
    y = now.getFullYear(),
    h = now.getHours() + now.getMinutes() / 60;
  const summer = (SCHEDULE.summer.months as readonly number[]).includes(m);
  const [em, ed] = easterSunday(y);
  const holiday = SCHEDULE.holidays.some(([hm, hd]) => m === hm && day === hd) || (m === em && day === ed);
  const openDay = !holiday && (summer || d !== SCHEDULE.regular.closedWeekday);
  const [pmStart, pmEnd] = summer ? SCHEDULE.summer.pm : SCHEDULE.regular.pm;
  const f = (x: number) => formatHour(x, locale);
  const hours = `${f(10)} › ${f(13)} · ${f(pmStart)} › ${f(pmEnd)}`;
  const L = locale === "en" ? LABELS.en(f) : LABELS.pt();

  if (!openDay) return { open: false, title: holiday ? L.hol : L.cl, sub: L.tom, hours, summer };
  if ((h >= 10 && h < 13) || (h >= pmStart && h < pmEnd))
    return {
      open: true,
      title: L.now,
      sub: h < 13 ? `${L.until(f(13))} · ${L.re(f(pmStart))}` : `${L.until(f(pmEnd))} · ${L.last}`,
      hours,
      summer,
    };
  if (h < 10) return { open: true, title: L.opens, sub: hours, hours, summer };
  if (h >= 13 && h < pmStart)
    return {
      open: true,
      title: L.reat(f(pmStart)),
      sub: `${L.lunch} · ${L.until(f(pmEnd)).replace(/^U/, "u").replace(/^A/, "a")}`,
      hours,
      summer,
    };
  return { open: false, title: L.clt, sub: !summer && d === 0 ? L.tue : L.tom, hours, summer };
}
