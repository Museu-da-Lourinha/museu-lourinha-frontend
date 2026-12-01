"use client";

import { addDays, lisbonToday, parseIso, toIso, weekday, type IsoDate } from "@/lib/bilheteira/availability";

type Props = {
  locale: string;
  /** Mês visível: YYYY-MM-01 */
  month: IsoDate;
  onMonth: (m: IsoDate) => void;
  selected: IsoDate | null;
  onSelect: (d: IsoDate) => void;
  isAvailable: (d: IsoDate) => boolean;
  /** Último mês navegável (YYYY-MM-01). */
  maxMonth: IsoDate;
  labels: { prev: string; next: string };
};

/** Calendário mensal (segunda a domingo), com os dias reserváveis a lima. */
export function Calendar({ locale, month, onMonth, selected, onSelect, isAvailable, maxMonth, labels }: Props) {
  const { y, m } = parseIso(month);
  const lang = locale === "en" ? "en-GB" : "pt-PT";
  const title = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m, 1)),
  );
  // Cabeçalho seg..dom (2026-11-30 é segunda-feira)
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 30 + i))),
  );
  const first = toIso(y, m, 1);
  const lead = (weekday(first) + 6) % 7; // dias em branco antes do dia 1
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const today = lisbonToday().date;
  const thisMonth = today.slice(0, 8) + "01";
  const prevMonth = toIso(y, m - 1, 1);
  const nextMonth = toIso(y, m + 1, 1);
  const fullDate = (d: IsoDate) =>
    new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(`${d}T00:00:00Z`),
    );

  return (
    <div className="bk-cal">
      <div className="bk-cal-head">
        <button
          aria-label={labels.prev}
          className="bk-cal-nav"
          disabled={month <= thisMonth}
          onClick={() => onMonth(prevMonth)}
          type="button"
        >
          ←
        </button>
        <span className="bk-cal-title" aria-live="polite">
          {title}
        </span>
        <button
          aria-label={labels.next}
          className="bk-cal-nav"
          disabled={nextMonth > maxMonth}
          onClick={() => onMonth(nextMonth)}
          type="button"
        >
          →
        </button>
      </div>
      {/* Sem role="grid": são botões numa grelha visual; cada um diz a data completa. */}
      <div className="bk-cal-grid">
        {weekdays.map((w) => (
          <span key={w} className="bk-cal-wd" aria-hidden="true">
            {w.replace(".", "").slice(0, 3)}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = addDays(first, i);
          const ok = isAvailable(d);
          const cls = ["bk-day", ok ? "ok" : "", d === selected ? "sel" : "", d === today ? "today" : ""]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={d}
              aria-label={fullDate(d)}
              aria-pressed={d === selected}
              className={cls}
              disabled={!ok}
              onClick={() => onSelect(d)}
              type="button"
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
