"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Product } from "@/data/bilheteira";
import {
  BOOKING_HORIZON_DAYS,
  addDays,
  firstBookableDate,
  isBookable,
  lisbonToday,
  sessionLabel,
  sessionsOn,
  type IsoDate,
} from "@/lib/bilheteira/availability";
import { formatPrice, tx } from "@/lib/bilheteira/catalog";
import { quote, type OrderError } from "@/lib/bilheteira/order";
import { allocate, isSmart, personTickets } from "@/lib/bilheteira/allocate";
import { Calendar } from "./Calendar";

const NIF_RE = /^\d{9}$/;
const noopSubscribe = () => () => {};

/**
 * Escolha de data, sessão e bilhetes + dados do comprador.
 *
 * O botão final valida tudo, envia para POST /api/bilheteira/orders (que volta a
 * validar e calcular no servidor, e reserva os lugares) e abre a página de
 * pagamento da ifthenpay.
 *
 * Só desenha depois de montar: as datas dependem do dia de hoje, e a página é
 * gerada no build (o HTML estático teria o "hoje" do dia do build).
 */
/** autoInvoice: fatura emitida automaticamente no Vendus e enviada por email. */
export function BookingPanel({ product, autoInvoice = false }: { product: Product; autoInvoice?: boolean }) {
  const t = useTranslations("BilheteiraPage.shop.booking");
  const locale = useLocale();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [date, setDate] = useState<IsoDate | null>(null);
  const [month, setMonth] = useState<IsoDate | null>(null);
  const [session, setSession] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [buyer, setBuyer] = useState({ name: "", email: "", nif: "", terms: false });
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const sessions = useMemo(() => (date ? sessionsOn(product, date) : []), [product, date]);
  // Visitas com pacotes/grupo: o cliente escolhe quem vem (qty = pessoas por bilhete
  // individual) e os bilhetes mais vantajosos são escolhidos aqui e no servidor.
  const smart = isSmart(product);
  const alloc = useMemo(() => (smart ? allocate(product, qty) : null), [smart, product, qty]);
  const quantities = alloc ? alloc.quantities : qty;
  const q = useMemo(
    () => quote(product, { date: date ?? "", session: session ?? "", quantities }),
    [product, date, session, quantities],
  );
  const choices = smart ? personTickets(product) : product.tickets;

  if (!mounted) return <div aria-busy className="bk bk-loading" />;

  // Mês inicial: o da primeira data reservável.
  const shownMonth = month ?? (firstBookableDate(product) ?? lisbonToday().date).slice(0, 8) + "01";
  const maxDate = addDays(lisbonToday().date, BOOKING_HORIZON_DAYS);
  const maxMonth = maxDate.slice(0, 8) + "01";
  const fmtDate = (d: IsoDate) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "pt-PT", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));

  const pickDate = (d: IsoDate) => {
    setDate(d);
    const s = sessionsOn(product, d);
    setSession(s.length === 1 ? s[0].start : null);
    setServerErrors([]);
  };

  const step = (id: string, dir: 1 | -1) => {
    const tk = product.tickets.find((x) => x.id === id)!;
    setQty((prev) => {
      const cur = prev[id] ?? 0;
      let next = cur + dir;
      if (dir === 1 && cur === 0) next = tk.minQty; // primeiro clique já dá o mínimo (ex.: grupos = 10)
      if (dir === -1 && cur <= tk.minQty) next = 0;
      next = Math.max(0, Math.min(tk.maxQty, next));
      return { ...prev, [id]: next };
    });
    setServerErrors([]);
  };

  const errMsg = (e: OrderError) => {
    const name = (id: string) => tx(product.tickets.find((x) => x.id === id)?.name, locale);
    switch (e.code) {
      case "no-session":
        return t("errors.session");
      case "no-tickets":
        return t("errors.tickets");
      case "min-qty":
        return t("errors.min", { ticket: name(e.ticketId), n: e.min });
      case "max-qty":
        return t("errors.max", { ticket: name(e.ticketId), n: e.max });
      case "capacity":
        return t("errors.capacity", { n: e.max });
      case "free-ratio":
        return t("errors.freeRatio");
      case "free-only":
        return t("errors.freeOnly", { n: e.max });
    }
  };

  const bad = {
    name: !buyer.name.trim(),
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer.email.trim()),
    nif: !!buyer.nif.trim() && !NIF_RE.test(buyer.nif.replace(/\s/g, "")),
    terms: !buyer.terms,
  };
  const buyerErrors: string[] = [];
  if (bad.name) buyerErrors.push(t("errors.name"));
  if (bad.email) buyerErrors.push(t("errors.email"));
  if (bad.nif) buyerErrors.push(t("errors.nif"));
  if (bad.terms) buyerErrors.push(t("errors.terms"));
  // Acessibilidade: campos com erro marcados e ligados à lista de erros.
  const invalid = (k: keyof typeof bad) =>
    submitted && bad[k] ? { "aria-invalid": true as const, "aria-describedby": "bk-errors" } : {};
  const orderErrors = date ? q.errors.map(errMsg) : [t("errors.date")];
  const allErrors = [...orderErrors, ...buyerErrors, ...serverErrors];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (orderErrors.length || buyerErrors.length || sending) {
      requestAnimationFrame(() => document.getElementById("bk-errors")?.focus());
      return;
    }
    setSending(true);
    setServerErrors([]);
    try {
      const res = await fetch("/api/bilheteira/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: product.slug,
          date,
          session,
          quantities,
          ...(smart ? { people: qty } : {}),
          buyer: { name: buyer.name, email: buyer.email, nif: buyer.nif },
          terms: buyer.terms,
          locale,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      const errs: string[] = (data.errors ?? []).map((x: OrderError | { code: "sold-out"; left: number } | { code: "too-many-pending" } | { code: "too-many-free" }) =>
        x.code === "sold-out"
          ? t("errors.soldOut", { n: x.left })
          : x.code === "too-many-pending"
            ? t("errors.tooManyPending")
            : x.code === "too-many-free"
              ? t("errors.tooManyFree")
              : (errMsg(x as OrderError) ?? t("errors.payError")),
      );
      setServerErrors(errs.length ? errs : [t("errors.payError")]);
    } catch {
      setServerErrors([t("errors.payError")]);
    }
    setSending(false);
  };

  return (
    <form className="bk" noValidate onSubmit={onSubmit}>
      <div className="bk-head">
        <span className="eyebrow">{t("eyebrow")}</span>
        <h3>{t("title")}</h3>
      </div>

      <div className="bk-body">
        <fieldset className="bk-step">
          <legend className="bk-label">
            <span>1</span> {t("date")}
          </legend>
          <Calendar
            isAvailable={(d) => d <= maxDate && isBookable(product, d)}
            labels={{ prev: t("prevMonth"), next: t("nextMonth") }}
            locale={locale}
            maxMonth={maxMonth}
            month={shownMonth}
            onMonth={setMonth}
            onSelect={pickDate}
            selected={date}
          />
          {product.leadDays > 0 && <p className="bk-hint">{t("lead", { n: product.leadDays })}</p>}
        </fieldset>

        <fieldset className="bk-step" disabled={!date}>
          <legend className="bk-label">
            <span>2</span> {t("session")}
          </legend>
          {date ? (
            <>
              <p className="bk-hint">{fmtDate(date)}</p>
              <div className="bk-times">
                {sessions.map((s) => (
                  <button
                    key={s.start}
                    aria-pressed={session === s.start}
                    className={`bk-time${session === s.start ? " sel" : ""}`}
                    onClick={() => {
                      setSession(s.start);
                      setServerErrors([]);
                    }}
                    type="button"
                  >
                    {sessionLabel(s, locale)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="bk-hint">{t("pickDateFirst")}</p>
          )}
        </fieldset>

        <fieldset className="bk-step">
          <legend className="bk-label">
            <span>3</span> {t(smart ? "people" : "tickets")}
          </legend>
          {smart && <p className="bk-hint">{t("peopleHint")}</p>}
          <ul className="bk-tickets">
            {choices.map((tk) => {
              const n = qty[tk.id] ?? 0;
              const name = tx(tk.name, locale);
              return (
                <li key={tk.id} className={n ? "on" : undefined}>
                  <div className="bk-tk">
                    <strong>{name}</strong>
                    {tk.note && <small>{tx(tk.note, locale)}</small>}
                    {tk.requiresId && <small>{t("requiresId")}</small>}
                    {tk.minQty > 1 && <small>{t("minQty", { n: tk.minQty })}</small>}
                  </div>
                  <span className="bk-price">{tk.priceCents ? formatPrice(tk.priceCents, locale) : t("free")}</span>
                  <div className="bk-qty">
                    <button aria-label={t("less", { ticket: name })} disabled={!n} onClick={() => step(tk.id, -1)} type="button">
                      −
                    </button>
                    <output aria-live="polite">{n}</output>
                    <button
                      aria-label={t("more", { ticket: name })}
                      disabled={n >= tk.maxQty}
                      onClick={() => step(tk.id, 1)}
                      type="button"
                    >
                      +
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <fieldset className="bk-step">
          <legend className="bk-label">
            <span>4</span> {t("buyer")}
          </legend>
          <div className="bk-grid">
            <label>
              {t("name")} *
              <input
                autoComplete="name"
                {...invalid("name")}
                onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                required
                type="text"
                value={buyer.name}
              />
            </label>
            <label>
              {t("email")} *
              <input
                autoComplete="email"
                {...invalid("email")}
                onChange={(e) => setBuyer({ ...buyer, email: e.target.value })}
                required
                type="email"
                value={buyer.email}
              />
            </label>
            <label>
              {t("nif")}
              <input
                inputMode="numeric"
                maxLength={11}
                {...invalid("nif")}
                onChange={(e) => setBuyer({ ...buyer, nif: e.target.value })}
                type="text"
                value={buyer.nif}
              />
              <small>{t(autoInvoice ? "nifHintAuto" : "nifHint")}</small>
            </label>
          </div>
          <label className="bk-check">
            <input checked={buyer.terms} {...invalid("terms")} onChange={(e) => setBuyer({ ...buyer, terms: e.target.checked })} type="checkbox" />
            <span>{t("terms")}</span>
          </label>
        </fieldset>

        <div className="bk-summary" aria-live="polite">
          <span className="bk-label">{t("summary")}</span>
          {q.lines.length ? (
            <ul>
              {q.lines.map((l) => (
                <li key={l.ticketId}>
                  <span>
                    {l.qty} × {tx(product.tickets.find((x) => x.id === l.ticketId)?.name, locale)}
                  </span>
                  <span>{formatPrice(l.totalCents, locale)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bk-hint">{t("noTickets")}</p>
          )}
          {date && (
            <p className="bk-when">
              {fmtDate(date)}
              {session && ` · ${sessionLabel(sessions.find((s) => s.start === session) ?? { start: session }, locale)}`}
            </p>
          )}
          {alloc && alloc.individualCents > alloc.totalCents && (
            <p className="bk-save">{t("bestPrice", { amount: formatPrice(alloc.individualCents - alloc.totalCents, locale) })}</p>
          )}
          <div className="bk-total">
            <span>{t("total")}</span>
            <strong>{formatPrice(q.totalCents, locale)}</strong>
          </div>
          <p className="bk-pay">{t("payWith")}</p>
        </div>

        {submitted && allErrors.length > 0 && (
          <ul className="bk-errors" id="bk-errors" role="alert" tabIndex={-1}>
            {allErrors.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}

        <button aria-busy={sending} className="btn btn-az bk-submit" disabled={sending} type="submit">
          {sending ? t("sending") : t("submit")}
        </button>
      </div>
    </form>
  );
}
