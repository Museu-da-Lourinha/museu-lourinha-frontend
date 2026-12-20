"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  loadCalendarMonth,
  type CalendarDay,
  type CalendarItem,
  type CalendarMonth,
} from "@/lib/backoffice/calendar-actions";
import type { WeatherIcon as WeatherIconKind } from "@/lib/weather";
import { SchoolPrebookingForm } from "@/components/backoffice/SchoolPrebookingForm";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const STATUS: Record<string, string> = {
  pendente: "Pendente",
  confirmada: "Confirmada",
};

const monthLabel = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const s = new Intl.DateTimeFormat("pt-PT", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const dayLabel = (date: string) => {
  const s = new Intl.DateTimeFormat("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const shift = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
/** Sábado ou domingo (AAAA-MM-DD). */
const isWeekend = (date: string) =>
  [0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const todayLisbon = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(
    new Date(),
  );

const Wave = () => (
  <svg aria-hidden="true" viewBox="0 0 16 8" width="14" height="7">
    <path
      d="M1 5c2-3 4-3 6 0s4 3 6 0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

/** Nuvem (24×24), deslocada na vertical por `dy`. */
const cloud = (dy = 0) =>
  `M7 ${17 + dy}h10.5a3.5 3.5 0 0 0 .4-6.98A5.5 5.5 0 0 0 7.3 ${9.6 + dy}A3.75 3.75 0 0 0 7 ${17 + dy}z`;

/** Ícones do tempo, desenhados a traço (cor do texto; o sol em amarelo). */
function WeatherIcon({ kind }: { kind: WeatherIconKind }) {
  const sun = (cx: number, cy: number, r: number, ray: number) => (
    <g className="wx-sun">
      <circle cx={cx} cy={cy} r={r} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return (
          <path
            key={i}
            d={`M${cx + c * (r + 2)} ${cy + s * (r + 2)}L${cx + c * (r + 2 + ray)} ${cy + s * (r + 2 + ray)}`}
          />
        );
      })}
    </g>
  );
  const drops = (lines: string) => <path className="wx-wet" d={lines} />;
  return (
    <svg
      className={`wx-icon wx-${kind}`}
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="40"
      height="40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "sun" && sun(12, 12, 4, 2.5)}
      {kind === "partly" && (
        <>
          {sun(8.5, 8, 2.8, 1.6)}
          <path d={cloud(2)} fill="var(--wx-bg, #fff)" />
        </>
      )}
      {kind === "cloud" && <path d={cloud()} />}
      {kind === "fog" && (
        <>
          <path d={cloud(-3)} />
          <path d="M5 17.5h14M7 20.5h10" />
        </>
      )}
      {kind === "drizzle" && (
        <>
          <path d={cloud(-3)} />
          {drops("M8.5 17.5v1M12 18.5v1M15.5 17.5v1M10 21v.5M14 21v.5")}
        </>
      )}
      {kind === "rain" && (
        <>
          <path d={cloud(-3)} />
          {drops("M8.5 17l-1 3M12.5 17l-1 3.5M16.5 17l-1 3")}
        </>
      )}
      {kind === "snow" && (
        <>
          <path d={cloud(-3)} />
          {drops("M8.5 18.5h.01M12 17.5h.01M15.5 18.5h.01M10 21h.01M14 21h.01")}
        </>
      )}
      {kind === "storm" && (
        <>
          <path d={cloud(-3)} />
          <path className="wx-bolt" d="M12.5 15.5l-2 3.5h3l-2 3.5" />
        </>
      )}
    </svg>
  );
}

/**
 * "Marcar pré-reserva": abre o calendário (ver `Calendar`) num modal.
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
  /** Muda a cada abertura: o calendário volta a abrir no dia de hoje, com dados frescos. */
  const [opened, setOpened] = useState(0);

  return (
    <>
      <button
        className={buttonClassName}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpened((n) => n + 1);
          ref.current?.showModal();
        }}
      >
        {children ?? `+ ${label}`}
      </button>
      <dialog
        ref={ref}
        className="bo-modal bo-cal-modal"
        aria-label="Calendário"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
      >
        <div className="bo-modal-in">
          {opened > 0 && (
            <Calendar
              key={opened}
              activities={activities}
              minDate={minDate}
              onClose={() => ref.current?.close()}
            />
          )}
        </div>
      </dialog>
    </>
  );
}

/**
 * Calendário com as visitas escolares, as pré-reservas, os feriados e o calendário do
 * Museu (quando ligado). Ao clicar num dia, o painel à direita mostra a maré baixa, a
 * previsão do tempo, as marcações e o botão "Pré-reservar este dia", que abre o
 * formulário nesse painel. Usado no modal (`CalendarDialog`) e direto no Dashboard.
 * Com `formInModal` (Dashboard), "Pré-reservar este dia" abre o formulário num modal.
 */
export function Calendar({
  activities,
  minDate,
  onClose,
  formInModal = false,
}: {
  activities: string[];
  minDate: string;
  onClose?: () => void;
  formInModal?: boolean;
}) {
  const titleId = useId();
  const formRef = useRef<HTMLDialogElement>(null);
  /** Dia do formulário no modal (só com `formInModal`). */
  const [modalDate, setModalDate] = useState<string | null>(null);
  /** Marcação com o rato por cima (popup com os detalhes) e a posição da etiqueta. */
  const [hover, setHover] = useState<{ item: CalendarItem; rect: DOMRect } | null>(null);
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

  // Carrega o mês atual ao aparecer.
  useEffect(() => {
    let alive = true;
    loadCalendarMonth(todayLisbon().slice(0, 7))
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  const selectDay = (date: string) => {
    setSelected(date);
    setFormDate(null);
    setDone(null);
  };

  const startForm = (date: string) => {
    setSelected(date);
    setDone(null);
    if (formInModal) {
      setModalDate(date);
      formRef.current?.showModal();
    } else setFormDate(date);
  };

  const days = data?.month === month ? data.days : null;
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // segunda = 0
  const today = todayLisbon();
  /** Dia mostrado no painel: o do formulário aberto ou, sem formulário, o selecionado. */
  const sel: CalendarDay | undefined = days?.find(
    (d) => d.date === (formDate ?? selected),
  );
  const bookable = (date: string) => date >= minDate;

  return (
    <>
      <div className="bo-modal-head">
        <div className="bo-cal-nav">
          <button
            type="button"
            className="bo-btn-sm"
            aria-label="Mês anterior"
            onClick={() => go(shift(month, -1))}
          >
            ‹
          </button>
          <h2 className="bo-h2" id={titleId} aria-live="polite">
            {monthLabel(month)}
          </h2>
          <button
            type="button"
            className="bo-btn-sm"
            aria-label="Mês seguinte"
            onClick={() => go(shift(month, 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="bo-btn-sm"
            onClick={() => {
              setSelected(today);
              setFormDate(null);
              setDone(null);
              go(today.slice(0, 7));
            }}
          >
            Hoje
          </button>
        </div>
        {onClose && (
          <button
            type="button"
            className="bo-modal-x"
            aria-label="Fechar"
            onClick={onClose}
          >
            <svg
              aria-hidden="true"
              fill="none"
              height="20"
              viewBox="0 0 24 24"
              width="20"
            >
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
              />
            </svg>
          </button>
        )}
      </div>

      <ul className="bo-cal-legend">
        <li>
          <i className="k-visit" /> Visita escolar
        </li>
        <li>
          <i className="k-pre" /> Pré-reserva
        </li>
        {data?.external.name && (
          <li>
            <i className="k-ext" /> {data.external.name}
          </li>
        )}
        <li>
          <i className="k-holiday" /> Feriado
        </li>
      </ul>
      {data?.external.status === "off" && (
        <p className="bo-muted bo-cal-note">
          O calendário do Museu ainda não está ligado: por agora aparecem só as
          visitas, as pré-reservas e os feriados.
        </p>
      )}
      {data?.external.status === "error" && (
        <p className="bo-msg bad">
          Não foi possível ler o {data.external.name}. As visitas e as marés
          estão atualizadas.
        </p>
      )}
      {error && (
        <p className="bo-msg bad">
          Não foi possível carregar o calendário. Tente de novo.
        </p>
      )}

      <div className="bo-cal-body">
        <div className="bo-cal" aria-busy={!days}>
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className={`bo-cal-wd${w === "Sáb" || w === "Dom" ? " we" : ""}`}
            >
              {w}
            </div>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <div key={`l${i}`} className="bo-cal-cell empty" />
          ))}
          {(
            days ??
            Array.from(
              { length: new Date(Date.UTC(y, m, 0)).getUTCDate() },
              (_, i) => ({
                date: `${month}-${String(i + 1).padStart(2, "0")}`,
                tides: [],
                weather: null,
                items: [],
              }),
            )
          ).map((d) => (
            <div
              key={d.date}
              className={`bo-cal-cell${isWeekend(d.date) ? " we" : ""}${d.date === selected ? " on" : ""}${d.date === today ? " today" : ""}${d.date < today ? " past" : ""}${d.date === formDate ? " form" : ""}`}
            >
              <button
                type="button"
                className="bo-cal-hit"
                aria-pressed={d.date === selected}
                aria-label={`${dayLabel(d.date)}${d.items.length ? `, ${d.items.length} marcaç${d.items.length === 1 ? "ão" : "ões"}` : ""}`}
                onClick={() => selectDay(d.date)}
              />
              <span className="bo-cal-n">{Number(d.date.slice(8))}</span>
              {d.items.slice(0, 3).map((it) => (
                <span
                  key={it.kind + it.id}
                  className={`bo-cal-chip k-${it.kind}`}
                  {...(it.kind === "visit" || it.kind === "pre"
                    ? {
                        onMouseEnter: (e: React.MouseEvent<HTMLSpanElement>) => setHover({ item: it, rect: e.currentTarget.getBoundingClientRect() }),
                        onMouseLeave: () => setHover(null),
                        onClick: () => selectDay(d.date),
                      }
                    : {})}
                >
                  {"time" in it && it.time ? `${it.time.slice(0, 5)} ` : ""}
                  {it.title}
                </span>
              ))}
              {d.items.length > 3 && (
                <span className="bo-cal-more">+{d.items.length - 3}</span>
              )}
            </div>
          ))}
          {/* Sempre 6 semanas: a grelha (e o modal) não mudam de tamanho de mês para mês. */}
          {Array.from(
            { length: 42 - lead - new Date(Date.UTC(y, m, 0)).getUTCDate() },
            (_, i) => (
              <div key={`t${i}`} className="bo-cal-cell empty" />
            ),
          )}
        </div>

        <aside
          className="bo-cal-side"
          aria-label={
            formDate ? "Nova pré-reserva" : sel ? dayLabel(sel.date) : "Dia"
          }
        >
          {formDate ? (
            <>
              <h3>Nova pré-reserva</h3>
              <p className="bo-cal-side-date">{dayLabel(formDate)}</p>
            </>
          ) : (
            sel && <h3>{dayLabel(sel.date)}</h3>
          )}
          {sel && (
            <>
              <dl className="bo-cal-cond">
                <div className="bo-cal-cond-tide">
                  <dt>
                    <Wave /> Maré baixa e ondas
                  </dt>
                  <dd>
                    {sel.tides.length
                      ? sel.tides.map((t) => (
                          <span key={t.low}>
                            das {t.from} às {t.to}{" "}
                            <small>(baixa-mar {t.low})</small>
                          </span>
                        ))
                      : "Sem maré baixa durante o dia"}
                    {!sel.weather?.waves && sel.date >= today && (
                      <span className="bo-muted">
                        Ondas: previsão só para os próximos 10 dias
                      </span>
                    )}
                    {sel.weather?.waves && (
                      <span className="bo-cal-waves">
                        Ondas{" "}
                        {String(sel.weather.waves.height).replace(".", ",")} m
                        {sel.weather.waves.period != null &&
                          ` · período ${sel.weather.waves.period} s`}
                        {sel.weather.waves.from &&
                          ` · de ${sel.weather.waves.from}`}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="bo-cal-cond-wx">
                  <dt>Tempo</dt>
                  <dd>
                    {sel.weather ? (
                      <div className="bo-cal-wx">
                        <WeatherIcon kind={sel.weather.icon} />
                        <div>
                          <span>
                            {sel.weather.label} · {sel.weather.min}–
                            {sel.weather.max} °C
                          </span>
                          {sel.weather.rainChance != null && (
                            <span>
                              Chuva {sel.weather.rainChance}%
                              {sel.weather.rain
                                ? ` (${String(sel.weather.rain).replace(".", ",")} mm)`
                                : ""}
                            </span>
                          )}
                          {sel.weather.wind != null && (
                            <span>
                              Vento {sel.weather.wind} km/h
                              {sel.weather.gusts != null &&
                                `, rajadas ${sel.weather.gusts} km/h`}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="bo-muted">
                        {sel.date < today
                          ? "—"
                          : "Previsão disponível só para os próximos 16 dias"}
                      </span>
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
                            <b>{it.time}</b> {it.title} · {it.activity} ·{" "}
                            {it.students} alunos ·{" "}
                            {STATUS[it.status] ?? it.status}
                          </a>
                        )}
                        {it.kind === "pre" && (
                          <a
                            href={`/backoffice/visitas-escolares/pre-reservas/${it.id}`}
                          >
                            <b>
                              {it.group
                                ? "Pré-reserva de grupo"
                                : "Pré-reserva"}
                            </b>{" "}
                            {it.group
                              ? it.title.replace(/^Grupo · /, "")
                              : it.title}
                            {it.activity ? ` · ${it.activity}` : ""} ·{" "}
                            {it.students} {it.group ? "pessoas" : "alunos"}
                            {it.notes && (
                              <span className="bo-muted">
                                {" "}
                                ·{" "}
                                {it.notes.length > 80
                                  ? `${it.notes.slice(0, 80)}…`
                                  : it.notes}
                              </span>
                            )}
                          </a>
                        )}
                        {it.kind === "holiday" && (
                          <span>
                            <b>Feriado</b> {it.title}
                          </span>
                        )}
                        {it.kind === "ext" && (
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
                  <button
                    type="button"
                    className="btn btn-az bo-cal-side-pre"
                    onClick={() => startForm(sel.date)}
                  >
                    Pré-reservar este dia
                  </button>
                )}
              </>
            )
          )}
        </aside>
      </div>
      {hover && <ItemPopup item={hover.item} rect={hover.rect} />}
      {formInModal && (
        <dialog
          ref={formRef}
          className="bo-modal bo-pre-modal"
          aria-label="Nova pré-reserva"
          onClick={(e) => e.target === formRef.current && formRef.current?.close()}
          onClose={() => setModalDate(null)}
        >
          {modalDate && (
            <div className="bo-modal-in">
              <div className="bo-modal-head">
                <div>
                  <h2 className="bo-h2">Nova pré-reserva</h2>
                  <p className="bo-cal-side-date">{dayLabel(modalDate)}</p>
                </div>
                <button type="button" className="bo-modal-x" aria-label="Fechar" onClick={() => formRef.current?.close()}>
                  <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                  </svg>
                </button>
              </div>
              <SchoolPrebookingForm
                key={modalDate}
                activities={activities}
                minDate={minDate}
                date={modalDate}
                onCancel={() => formRef.current?.close()}
                onDone={(msg) => {
                  setSelected(modalDate);
                  setDone(msg);
                  formRef.current?.close();
                  go(month);
                }}
              />
            </div>
          )}
        </dialog>
      )}
    </>
  );
}

const KIND_LABEL = (it: CalendarItem) =>
  it.kind === "visit" ? "Visita escolar" : it.kind === "pre" ? (it.group ? "Pré-reserva de grupo" : "Pré-reserva") : it.kind === "holiday" ? "Feriado" : "Calendário do Museu";

/** Popup com os detalhes de uma marcação, junto à etiqueta (por baixo, ou por cima se não couber). */
function ItemPopup({ item, rect }: { item: CalendarItem; rect: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const below = rect.bottom + 6;
    const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
    setPos({ left, top });
  }, [rect]);
  return (
    <div
      ref={ref}
      className={`bo-cal-pop k-${item.kind}`}
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { left: rect.left, top: rect.bottom + 6, visibility: "hidden" }}
    >
      <p className="bo-cal-pop-kind">{KIND_LABEL(item)}</p>
      <p className="bo-cal-pop-title">{item.title}</p>
      {item.details.length > 0 && (
        <dl>
          {item.details.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v.length > 280 ? `${v.slice(0, 280)}…` : v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
