"use client";

import { useActionState, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { joinOnline, type JoinState } from "@/lib/socios/actions";

type TierOpt = { value: string; label: string; price: string };

/** Inscrição online de Guardião: dados, modalidade e, no fim, o pagamento (ifthenpay). */
export function JoinForm({ locale, tiers, initialTier, year }: { locale: string; tiers: TierOpt[]; initialTier: string; year: number }) {
  const t = useTranslations("SociosPage.join");
  const uid = useId();
  const [tier, setTier] = useState(initialTier);
  const [family, setFamily] = useState([0, 1]);
  const [nextKey, setNextKey] = useState(2);
  const [state, action, pending] = useActionState<JoinState, FormData>(joinOnline.bind(null, locale), {});
  const bad = (k: string) => (state.fields?.includes(k) ? { "aria-invalid": true as const, "aria-describedby": `${uid}-err` } : {});
  const price = tiers.find((x) => x.value === tier)?.price ?? "";

  const field = (k: string, type = "text", opts: { required?: boolean; ac?: string; full?: boolean; extra?: Record<string, unknown> } = {}) => {
    const required = opts.required ?? true;
    return (
      <label key={k} className={opts.full ? "full" : undefined}>
        <span>
          {t(k)} {required && <span aria-hidden="true">*</span>}
        </span>
        <input name={k} type={type} required={required} autoComplete={opts.ac} {...opts.extra} {...bad(k)} />
      </label>
    );
  };

  return (
    <div className="school-form socio-join">
      <div className="sf-head">
        <span className="eyebrow">{t("tier")}</span>
        <h3>{t("title")}</h3>
      </div>
      <form action={action}>
        <div className="sf-group" role="radiogroup" aria-labelledby={`${uid}-tier`}>
          <span className="sf-label" id={`${uid}-tier`}>
            {t("tier")}
          </span>
          <div className="socio-tiers">
            {tiers.map((o) => (
              <label key={o.value} className={`socio-tier${tier === o.value ? " on" : ""}`}>
                <input checked={tier === o.value} name="tier" onChange={() => setTier(o.value)} type="radio" value={o.value} />
                <strong>{o.label}</strong>
                <span>{t("perYear", { amount: o.price })}</span>
              </label>
            ))}
          </div>
          <p className="socio-hint">{t("yearNote", { year })}</p>
        </div>

        <div className="sf-group" role="group" aria-labelledby={`${uid}-p`}>
          <span className="sf-label" id={`${uid}-p`}>
            {t("groupPerson")}
          </span>
          <div className="grid2">
            {field("name", "text", { ac: "name", full: true })}
            {field("email", "email", { ac: "email" })}
            {field("phone", "tel", { ac: "tel" })}
            {field("birthDate", "date", { ac: "bday", required: tier === "jovem" })}
            {field("nif", "text", { required: false, extra: { inputMode: "numeric", pattern: "\\d{9}", maxLength: 9 } })}
          </div>
        </div>

        <div className="sf-group" role="group" aria-labelledby={`${uid}-a`}>
          <span className="sf-label" id={`${uid}-a`}>
            {t("groupAddress")}
          </span>
          <div className="grid2">
            {field("address", "text", { ac: "street-address", full: true })}
            {field("postalCode", "text", { ac: "postal-code" })}
            {field("city", "text", { ac: "address-level2" })}
          </div>
        </div>

        {tier === "familia" && (
          <div className="sf-group" role="group" aria-labelledby={`${uid}-f`}>
            <span className="sf-label" id={`${uid}-f`}>
              {t("familyTitle")}
            </span>
            <p className="socio-hint">{t("familyHelp")}</p>
            {family.map((k, i) => (
              <div key={k} className="grid2 socio-fam">
                <label>
                  <span>
                    {t("familyName")} {i < 2 && <span aria-hidden="true">*</span>}
                  </span>
                  <input name="famName" required={i < 2} />
                </label>
                <label>
                  <span>{t("familyBirth")}</span>
                  <input name="famBirth" type="date" />
                </label>
                {i >= 2 && (
                  <button className="socio-link" type="button" onClick={() => setFamily(family.filter((x) => x !== k))}>
                    {t("remove")}
                  </button>
                )}
              </div>
            ))}
            {family.length < 5 && (
              <button
                className="btn btn-ol"
                type="button"
                onClick={() => {
                  setFamily([...family, nextKey]);
                  setNextKey(nextKey + 1);
                }}
              >
                + {t("addPerson")}
              </button>
            )}
          </div>
        )}

        <input aria-hidden="true" autoComplete="off" className="sf-hp" name="website" tabIndex={-1} />
        <label className="check">
          <input name="consent" required type="checkbox" {...bad("consent")} />
          <span>{t("consent")}</span>
        </label>

        {state.error && (
          <p className="sf-error" id={`${uid}-err`} role="alert" tabIndex={-1}>
            {t(`errors.${state.error}`)}
          </p>
        )}
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? t("sending") : t("submit", { amount: price })}
        </button>
      </form>
    </div>
  );
}
