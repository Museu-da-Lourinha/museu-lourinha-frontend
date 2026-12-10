"use client";

import { useRef, useState } from "react";
import { loadCalendarMonth, type CalendarDay, type CalendarMonth } from "@/lib/backoffice/calendar-actions";
import { SchoolPrebookingForm } from "@/components/backoffice/SchoolPrebookingForm";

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
/** Sábado ou domingo (AAAA-MM-DD). */
const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const todayLisbon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());

const Wave = () => (
  <svg aria-hidden="true" viewBox="0 0 16 8" width="14" height="7">
    <path d="M1 5c2-3 4-3 6 0s4 3 6 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * "Marcar pré-reserva": abre o calendário num modal com as visitas escolares, as
 * pré-reservas e os eventos do Outlook (quando ligado). Ao clicar num dia, o painel à
 * direita mostra a maré baixa, a previsão do tempo, as marcações e o botão
 * "Pré-reservar este dia", que abre o formulário nesse painel.
 */
export function CalendarDialog({
  activities,
  minDate,
  label = "Marcar pré-reserva",
  buttonClassName = "btn btn-az",
  children,
}: {
  activities: string[];
  minDate: string;
  label?: string;
  buttonClassName?: string;
  /** Conteúdo do botão (por omissão, "+ Marcar pré-reserva"). */
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(() => todayLisbon().slice(0, 7));
  const [data, setData] = useState<CalendarMonth | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string>(() => todayLisbon());
  /** Dia com o formulário aberto no painel (null = o painel mostra o dia selecionado). */
  const [formDate, setFormDate] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  /** Muda para um mês e carrega-o. */
  const go = async (m: string) => {
    setMonth(m);
    setError(false);
    try {
      setData(await loadCalendarMonth(m));
    } catch {
      setError(true);
    }
  };

  const open = () => {
    const today = todayLisbon();
    setSelected(today);
    setFormDate(null);
    setDone(null);
    go(today.slice(0, 7));
    ref.current?.showModal();
  };

  const startForm = (date: string) => {
    setSelected(date);
    setFormDate(date);
    setDone(null);
  };

  const days = data?.month === month ? data.days : null;
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // segunda = 0
  const today = todayLisbon();
  const sel: CalendarDay | undefined = days?.find((d) => d.date === selected);
  const bookable = (date: string) => date >= minDate;

  return (
    <>
      <button className={buttonClassName} type="button" aria-haspopup="dialog" onClick={open}>
        {children ?? `+ ${label}`}
      </button>
      <dialog ref={ref} className="bo-modal bo-cal-modal" aria-labelledby="cal-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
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
              <button
                type="button"
                className="bo-btn-sm"
                onClick={() => {
                  setSelected(today);
                  go(today.slice(0, 7));
                }}
              >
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

          <div className="bo-cal-body">
            <div className="bo-cal" aria-busy={!days}>
              {WEEKDAYS.map((w) => (
                <div key={w} className={`bo-cal-wd${w === "Sáb" || w === "Dom" ? " we" : ""}`}>
                  {w}
                </div>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <div key={`l${i}`} className="bo-cal-cell empty" />
              ))}
              {(days ?? Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => ({ date: `${month}-${String(i + 1).padStart(2, "0")}`, tides: [], weather: null, items: [] }))).map(
                (d) => (
                  <div
                    key={d.date}
                    className={`bo-cal-cell${isWeekend(d.date) ? " we" : ""}${d.date === selected ? " on" : ""}${d.date === today ? " today" : ""}${d.date < today ? " past" : ""}${d.date === formDate ? " form" : ""}`}
                  >
                    <button
                      type="button"
                      className="bo-cal-hit"
                      aria-pressed={d.date === selected}
                      aria-label={`${dayLabel(d.date)}${d.items.length ? `, ${d.items.length} marcaç${d.items.length === 1 ? "ão" : "ões"}` : ""}`}
                      onClick={() => {
                        setSelected(d.date);
                        setFormDate(null);
                        setDone(null);
                      }}
                    />
                    <span className="bo-cal-n">{Number(d.date.slice(8))}</span>
                    {d.items.slice(0, 3).map((it) => (
                      <span key={it.kind + it.id} className={`bo-cal-chip k-${it.kind}`}>
                        {"time" in it && it.time ? `${it.time.slice(0, 5)} ` : ""}
                        {it.title}
                      </span>
                    ))}
                    {d.items.length > 3 && <span className="bo-cal-more">+{d.items.length - 3}</span>}
                  </div>
                ),
              )}
            </div>

            <aside className="bo-cal-side" aria-label={formDate ? "Nova pré-reserva" : sel ? dayLabel(sel.date) : "Dia"}>
              {sel && (
                <>
                  <h3>{formDate ? "Nova pré-reserva" : dayLabel(sel.date)}</h3>
                  {formDate && <p className="bo-cal-side-date">{dayLabel(sel.date)}</p>}
                  <dl className="bo-cal-cond">
                    <div className="bo-cal-cond-tide">
                      <dt>
                        <Wave /> Maré baixa
                      </dt>
                      <dd>
                        {sel.tides.length
                          ? sel.tides.map((t) => (
                              <span key={t.low}>
                                das {t.from} às {t.to} <small>(baixa-mar {t.low})</small>
                              </span>
                            ))
                          : "Sem maré baixa durante o dia"}
                      </dd>
                    </div>
                    <div className="bo-cal-cond-wx">
                      <dt>Tempo</dt>
                      <dd>
                        {sel.weather ? (
                          <>
                            <span>
                              {sel.weather.label} · {sel.weather.min}–{sel.weather.max} °C
                            </span>
                            <span>
                              {sel.weather.rainChance != null && `Chuva ${sel.weather.rainChance}%`}
                              {sel.weather.rain ? ` (${String(sel.weather.rain).replace(".", ",")} mm)` : ""}
                              {sel.weather.wind != null && ` · Vento ${sel.weather.wind} km/h`}
                              {sel.weather.gusts != null && `, rajadas ${sel.weather.gusts}`}
                            </span>
                          </>
                        ) : (
                          <span className="bo-muted">{sel.date < today ? "—" : "Previsão disponível só para os próximos 16 dias"}</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </>
              )}
              {done && (
                <p className="bo-msg ok" role="status">
                  {done}
                </p>
              )}
              {formDate ? (
                <SchoolPrebookingForm
                  key={formDate}
                  activities={activities}
                  minDate={minDate}
                  date={formDate}
                  onCancel={() => setFormDate(null)}
                  onDone={(msg) => {
                    setDone(msg);
                    setFormDate(null);
                    go(month);
                  }}
                />
              ) : (
                sel && (
                  <>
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
                    {bookable(sel.date) && (
                      <button type="button" className="btn btn-az bo-cal-side-pre" onClick={() => startForm(sel.date)}>
                        Pré-reservar este dia
                      </button>
                    )}
                  </>
                )
              )}
            </aside>
          </div>
        </div>
      </dialog>
    </>
  );
}
