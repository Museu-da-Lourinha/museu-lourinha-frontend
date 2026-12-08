"use client";

import { useRef, useState } from "react";
import { loadCalendarMonth, type CalendarDay, type CalendarMonth } from "@/lib/backoffice/calendar-actions";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const STATUS: Record<string, string> = { pendente: "Pendente", confirmada: "Confirmada" };

const monthLabel = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const s = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const dayLabel = (date: string) => {
  const s = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const shift = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const todayLisbon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());

const Wave = () => (
  <svg aria-hidden="true" viewBox="0 0 16 8" width="14" height="7">
    <path d="M1 5c2-3 4-3 6 0s4 3 6 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Calendário do backoffice num modal: visitas escolares, pré-reservas, eventos do
 * Outlook (quando ligado) e, em cada dia, as janelas de maré baixa nas praias da
 * Lourinhã. Com `onPick`, mostra "Escolher este dia" (ex.: no formulário da pré-reserva).
 */
export function CalendarDialog({
  label = "Calendário",
  className = "btn btn-ol",
  initialDate,
  onPick,
}: {
  label?: string;
  className?: string;
  /** Dia a abrir (AAAA-MM-DD); por omissão, hoje. */
  initialDate?: () => string | undefined;
  onPick?: (date: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(() => todayLisbon().slice(0, 7));
  const [data, setData] = useState<CalendarMonth | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  /** Muda para um mês e carrega-o. */
  const go = async (m: string) => {
    setMonth(m);
    setError(false);
    try {
      const d = await loadCalendarMonth(m);
      setData(d);
    } catch {
      setError(true);
    }
  };

  const open = () => {
    const start = initialDate?.() || todayLisbon();
    setSelected(start);
    go(start.slice(0, 7));
    ref.current?.showModal();
  };

  const days = data?.month === month ? data.days : null;
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // segunda = 0
  const sel: CalendarDay | undefined = days?.find((d) => d.date === selected);
  const today = todayLisbon();

  return (
    <>
      <button className={className} type="button" aria-haspopup="dialog" onClick={open}>
        {label}
      </button>
      <dialog
        ref={ref}
        className="bo-modal bo-cal-modal"
        aria-labelledby="cal-title"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
      >
        <div className="bo-modal-in">
          <div className="bo-modal-head">
            <div className="bo-cal-nav">
              <button type="button" className="bo-btn-sm" aria-label="Mês anterior" onClick={() => go(shift(month, -1))}>
                ‹
              </button>
              <h2 className="bo-h2" id="cal-title" aria-live="polite">
                {monthLabel(month)}
              </h2>
              <button type="button" className="bo-btn-sm" aria-label="Mês seguinte" onClick={() => go(shift(month, 1))}>
                ›
              </button>
              <button type="button" className="bo-btn-sm" onClick={() => {
                setSelected(today);
                go(today.slice(0, 7));
              }}>
                Hoje
              </button>
            </div>
            <button type="button" className="bo-modal-x" aria-label="Fechar" onClick={() => ref.current?.close()}>
              <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
            </button>
          </div>

          <ul className="bo-cal-legend">
            <li>
              <span className="bo-cal-tide">
                <Wave />
              </span>
              Maré baixa (2 h antes e depois da baixa-mar)
            </li>
            <li>
              <i className="k-visit" /> Visita escolar
            </li>
            <li>
              <i className="k-pre" /> Pré-reserva
            </li>
            <li>
              <i className="k-outlook" /> Outlook
            </li>
          </ul>
          {data?.outlook === "off" && <p className="bo-muted bo-cal-note">O calendário do Outlook ainda não está ligado: por agora aparecem só as visitas e as pré-reservas.</p>}
          {data?.outlook === "error" && <p className="bo-msg bad">Não foi possível ler o calendário do Outlook. As visitas e as marés estão atualizadas.</p>}
          {error && <p className="bo-msg bad">Não foi possível carregar o calendário. Tente de novo.</p>}

          <div className="bo-cal" aria-busy={!days}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="bo-cal-wd">
                {w}
              </div>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <div key={`l${i}`} className="bo-cal-cell empty" />
            ))}
            {(days ?? Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => ({ date: `${month}-${String(i + 1).padStart(2, "0")}`, tides: [], items: [] }))).map(
              (d) => (
                <button
                  key={d.date}
                  type="button"
                  className={`bo-cal-cell${d.date === selected ? " on" : ""}${d.date === today ? " today" : ""}${d.date < today ? " past" : ""}`}
                  aria-pressed={d.date === selected}
                  aria-label={`${dayLabel(d.date)}${d.items.length ? `, ${d.items.length} marcaç${d.items.length === 1 ? "ão" : "ões"}` : ""}`}
                  onClick={() => setSelected(d.date)}
                >
                  <span className="bo-cal-n">{Number(d.date.slice(8))}</span>
                  {d.tides.map((t) => (
                    <span key={t.low} className="bo-cal-tide">
                      <Wave />
                      {t.from}–{t.to}
                    </span>
                  ))}
                  {d.items.slice(0, 3).map((it) => (
                    <span key={it.kind + it.id} className={`bo-cal-chip k-${it.kind}`}>
                      {"time" in it && it.time ? `${it.time.slice(0, 5)} ` : ""}
                      {it.title}
                    </span>
                  ))}
                  {d.items.length > 3 && <span className="bo-cal-more">+{d.items.length - 3}</span>}
                </button>
              ),
            )}
          </div>

          {sel && (
            <section className="bo-cal-day" aria-label={dayLabel(sel.date)}>
              <div className="bo-cal-day-head">
                <h3>{dayLabel(sel.date)}</h3>
                {onPick && sel.date > today && (
                  <button
                    type="button"
                    className="btn btn-az"
                    onClick={() => {
                      onPick(sel.date);
                      ref.current?.close();
                    }}
                  >
                    Escolher este dia
                  </button>
                )}
              </div>
              <p className="bo-cal-tides">
                <strong>Maré baixa:</strong>{" "}
                {sel.tides.length ? sel.tides.map((t) => `das ${t.from} às ${t.to}`).join(" · ") : "—"}
              </p>
              {sel.items.length ? (
                <ul className="bo-cal-list">
                  {sel.items.map((it) => (
                    <li key={it.kind + it.id} className={`k-${it.kind}`}>
                      {it.kind === "visit" && (
                        <a href={`/backoffice/visitas-escolares/${it.id}`}>
                          <b>{it.time}</b> {it.title} · {it.activity} · {it.students} alunos · {STATUS[it.status] ?? it.status}
                        </a>
                      )}
                      {it.kind === "pre" && (
                        <span>
                          <b>Pré-reserva</b> {it.title} · {it.activity} · {it.students} alunos
                        </span>
                      )}
                      {it.kind === "outlook" && (
                        <span>
                          <b>{it.time ?? "Dia inteiro"}</b> {it.title}
                          {it.location ? ` · ${it.location}` : ""}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="bo-muted">Nada marcado neste dia.</p>
              )}
            </section>
          )}
        </div>
      </dialog>
    </>
  );
}
