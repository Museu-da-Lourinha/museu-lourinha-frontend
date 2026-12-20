"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

/**
 * Pedido de visita escolar num modal (<dialog> nativo: prende o foco, fecha com
 * Escape e devolve o foco ao botão). O pedido vai para /api/visitas-escolares,
 * fica na base de dados (backoffice → Visitas escolares) e o Museu recebe um email.
 * O endereço #form-visitas-escolares abre o modal diretamente.
 * Com ?pre=<token> (link do email de pré-reserva enviado pelo Museu), o formulário
 * abre já com a data, a atividade, o nº de alunos, o telemóvel e o email preenchidos.
 */
const FIELDS = {
  visit: [
    ["date", "date"],
    ["arrival", "time"],
    ["end", "time"],
  ],
  school: [
    ["schoolName", "text", "organization"],
    ["address", "text", "street-address"],
    ["year", "text", "off"],
    ["students", "number", "off"],
    ["companions", "number", "off"],
    ["schoolPhone", "tel", "tel"],
    ["nif", "text", "off"],
  ],
  contact: [
    ["teacher", "text", "name"],
    ["mobile", "tel", "tel"],
    ["email", "email", "email"],
  ],
} as const;

type Prefill = { date: string; students: number; activity: number | null; schoolName: string | null; email: string; mobile: string };

type ErrorCode = "invalid" | "past-date" | "end-before-arrival" | "too-many" | "server";
const ERROR_KEY: Record<ErrorCode, string> = {
  invalid: "invalid",
  "past-date": "pastDate",
  "end-before-arrival": "endBeforeArrival",
  "too-many": "tooMany",
  server: "server",
};

export function SchoolVisitDialog({
  cta,
  className = "btn btn-lm",
  activity,
}: {
  cta: React.ReactNode;
  className?: string;
  /** Índice da atividade pré-escolhida (lista `activities`), p. ex. vindo da página do produto. */
  activity?: number;
}) {
  const t = useTranslations("VisitarPage.school.form");
  const tSite = useTranslations("Site");
  const locale = useLocale();
  const uid = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"form" | "sending" | "done">("form");
  const [error, setError] = useState<{ code: ErrorCode; fields: string[] } | null>(null);
  const [pre, setPre] = useState<{ token: string; data: Prefill } | null>(null);
  /** Link de pré-reserva que já não serve (cancelada, já preenchida ou data passada). */
  const [preInvalid, setPreInvalid] = useState(false);

  const open = () => {
    if (state === "done") setState("form");
    setError(null);
    ref.current?.showModal();
  };

  // Ligações antigas para #form-visitas-escolares abrem o modal.
  useEffect(() => {
    const check = () => {
      // Com ?pre= o modal só abre depois de chegarem os dados (ver abaixo), para não aparecer vazio.
      if (new URLSearchParams(window.location.search).has("pre")) return;
      if (window.location.hash === "#form-visitas-escolares" && !ref.current?.open) ref.current?.showModal();
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  // Link de pré-reserva: vai buscar os dados e abre o formulário preenchido.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("pre");
    if (!token) return;
    let alive = true;
    fetch(`/api/visitas-escolares/pre/${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Prefill>) : null))
      .then((data) => {
        if (!alive) return;
        if (data) setPre({ token, data });
        else setPreInvalid(true);
        if (!ref.current?.open) ref.current?.showModal();
      })
      .catch(() => {
        if (!alive) return;
        setPreInvalid(true);
        if (!ref.current?.open) ref.current?.showModal();
      });
    return () => {
      alive = false;
    };
  }, []);

  const preValue = (k: string): string | undefined => {
    if (!pre) return undefined;
    const v = (pre.data as Record<string, unknown>)[k];
    return v == null ? undefined : String(v);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { ...Object.fromEntries(fd), accept: fd.get("accept") === "on", locale };
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/visitas-escolares", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        setState("done");
        setPre(null);
        setPreInvalid(false);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: ErrorCode; fields?: string[] };
      setError({ code: data.error && ERROR_KEY[data.error] ? data.error : "server", fields: data.fields ?? [] });
    } catch {
      setError({ code: "server", fields: [] });
    }
    setState("form");
    requestAnimationFrame(() => document.getElementById(`${uid}-err`)?.focus());
  };

  const bad = (k: string) => (error?.fields.includes(k) ? { "aria-invalid": true as const, "aria-describedby": `${uid}-err` } : {});
  const field = ([k, type, ac]: readonly [string, string, string?]) => (
    <label key={k}>
      <span>
        {t(`fields.${k}`)} <span aria-hidden="true">*</span>
      </span>
      <input
        autoFocus={k === "date"}
        name={k}
        required
        type={type}
        autoComplete={ac}
        defaultValue={preValue(k)}
        {...(type === "number" ? { min: k === "students" ? 1 : 0, inputMode: "numeric" as const } : {})}
        {...(k === "nif" ? { inputMode: "numeric" as const, pattern: "\\d{9}", maxLength: 9 } : {})}
        {...bad(k)}
      />
    </label>
  );
  const group = (key: "visit" | "school" | "activity" | "contact", children: React.ReactNode) => (
    <div className="sf-group" role="group" aria-labelledby={`${uid}-${key}`}>
      <span className="sf-label" id={`${uid}-${key}`}>
        {t(`groups.${key}`)}
      </span>
      {children}
    </div>
  );

  return (
    <>
      <button ref={trigger} className={className} type="button" onClick={open} aria-haspopup="dialog">
        {cta}
      </button>
      <dialog ref={ref} className="sf-dialog" data-lenis-prevent aria-labelledby={`${uid}-title`}
        onClose={() => {
          if (window.location.hash === "#form-visitas-escolares") history.replaceState(null, "", window.location.pathname + window.location.search);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="school-form">
          <div className="sf-head">
            <span className="eyebrow">{t("eyebrow")}</span>
            <h3 id={`${uid}-title`}>{state === "done" ? t("done.title") : t("title")}</h3>
            <button type="button" className="sf-x" aria-label={tSite("close")} onClick={() => ref.current?.close()}>
              <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
            </button>
          </div>

          {state === "done" ? (
            <div className="sf-done" role="status">
              <p>{t("done.text")}</p>
              <button className="btn btn-az" type="button" onClick={() => ref.current?.close()}>
                {tSite("close")}
              </button>
            </div>
          ) : (
            <form key={pre ? "pre" : "blank"} onSubmit={onSubmit} noValidate={false}>
              {pre && <input name="pre" type="hidden" value={pre.token} />}
              <div className="sf-body">
                {preInvalid && (
                  <p className="sf-note" role="status">
                    {t("preInvalid")}
                  </p>
                )}
                {group("visit", <div className="grid2">{FIELDS.visit.map(field)}</div>)}
                {group("school", <div className="grid2">{FIELDS.school.map(field)}</div>)}
                {group(
                  "activity",
                  <label className="full">
                    <span>
                      {t("fields.activity")} <span aria-hidden="true">*</span>
                    </span>
                    <select name="activity" required defaultValue={pre?.data.activity ?? activity ?? ""} {...bad("activity")}>
                      <option value="">{t("choose")}</option>
                      {(t.raw("activities") as string[]).map((a, i) => (
                        <option key={a} value={i}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </label>,
                )}
                {group("contact", <div className="grid2">{FIELDS.contact.map(field)}</div>)}
                {/* Armadilha para robôs: invisível e fora do Tab. */}
                <input name="sf_hp" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sf-hp" />
                <div className="decl">
                  <h4>{t("declTitle")}</h4>
                  {(t.raw("decl") as string[]).map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  <label className="check">
                    <input name="accept" required type="checkbox" {...bad("accept")} /> <span>{t("accept")}</span>
                  </label>
                </div>
                {error && (
                  <p className="sf-error" id={`${uid}-err`} role="alert" tabIndex={-1}>
                    {t(`errors.${error.code === "invalid" && !error.fields.includes("nif") ? "invalidFields" : ERROR_KEY[error.code]}`)}
                    {error.code === "invalid" && error.fields.length > 0 && (
                      <>
                        {" "}
                        ({error.fields.map((k) => (k === "accept" ? t("declTitle") : t.has(`fields.${k}`) ? t(`fields.${k}`) : k)).join(", ")})
                      </>
                    )}
                  </p>
                )}
                <button className="btn btn-az" type="submit" disabled={state === "sending"} aria-busy={state === "sending"}>
                  {state === "sending" ? t("sending") : t("submit")}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
