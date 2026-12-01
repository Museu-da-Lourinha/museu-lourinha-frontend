"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";

/**
 * Formulário de pedido de visita escolar. Envia para o Web3Forms, que
 * reencaminha o pedido por email ao Museu e depois redireciona para
 * /[locale]/obrigado. Todos os campos são obrigatórios.
 *
 * A access key do Web3Forms é pública por natureza (vai no HTML).
 */
const WEB3FORMS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY ?? "b09af903-469c-4d7a-a933-7dcca85bdc21";

/** `name` de cada campo = etiqueta que aparece no email recebido pelo Museu. Não traduzir. */
const NAMES = {
  date: "Data da Visita",
  arrival: "Hora de Chegada à Lourinhã",
  end: "Hora de Fim da Visita (previsível)",
  schoolName: "Nome da Escola",
  address: "Morada",
  year: "Ano de Escolaridade",
  students: "Nº de Alunos",
  companions: "Nº de Acompanhantes",
  schoolPhone: "Nº de Contacto da Escola",
  nif: "Nº de Identificação Fiscal",
  activity: "Atividade",
  teacher: "Professor Responsável",
  mobile: "Telemóvel",
  email: "Email",
} as const;

type FieldKey = keyof typeof NAMES;

export function SchoolForm() {
  const t = useTranslations("VisitarPage.school.form");
  const locale = useLocale();
  const uid = useId();

  const field = (k: FieldKey, type: string, extra: Record<string, string> = {}) => (
    <label>
      {t(`fields.${k}`)} <span aria-hidden="true">*</span>
      <input name={NAMES[k]} required type={type} {...extra} />
    </label>
  );

  return (
    <div className="school-form reveal">
      <div className="sf-head">
        <span className="eyebrow">{t("eyebrow")}</span>
        <h3>{t("title")}</h3>
      </div>
      <form
        action="https://api.web3forms.com/submit"
        method="POST"
        onSubmit={(e) => {
          // O redirect tem de ser absoluto: usa o domínio onde o site está a correr.
          const r = e.currentTarget.elements.namedItem("redirect") as HTMLInputElement | null;
          if (r) r.value = `${window.location.origin}/${locale}/obrigado`;
        }}
      >
        <input name="access_key" type="hidden" value={WEB3FORMS_KEY} />
        <input name="subject" type="hidden" value={t("subject")} />
        <input name="redirect" type="hidden" defaultValue="" />
        <div className="sf-body">
          <div className="sf-group" role="group" aria-labelledby={`${uid}-visit`}>
            <span className="sf-label" id={`${uid}-visit`}>
              {t("groups.visit")}
            </span>
            <div className="grid2">
              {field("date", "date")}
              {field("arrival", "time")}
              {field("end", "time")}
            </div>
          </div>
          <div className="sf-group" role="group" aria-labelledby={`${uid}-school`}>
            <span className="sf-label" id={`${uid}-school`}>
              {t("groups.school")}
            </span>
            <div className="grid2">
              {field("schoolName", "text", { autoComplete: "organization" })}
              {field("address", "text", { autoComplete: "street-address" })}
              {field("year", "text", { autoComplete: "off" })}
              {field("students", "number", { min: "1" })}
              {field("companions", "number", { min: "0" })}
              {field("schoolPhone", "tel", { autoComplete: "tel" })}
              {field("nif", "text", { autoComplete: "off" })}
            </div>
          </div>
          <div className="sf-group" role="group" aria-labelledby={`${uid}-activity`}>
            <span className="sf-label" id={`${uid}-activity`}>
              {t("groups.activity")}
            </span>
            <label className="full">
              {t("fields.activity")} <span aria-hidden="true">*</span>
              <select name={NAMES.activity} required defaultValue="">
                <option value="">{t("choose")}</option>
                {(t.raw("activities") as string[]).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="sf-group" role="group" aria-labelledby={`${uid}-contact`}>
            <span className="sf-label" id={`${uid}-contact`}>
              {t("groups.contact")}
            </span>
            <div className="grid2">
              {field("teacher", "text", { autoComplete: "name" })}
              {field("mobile", "tel", { autoComplete: "tel" })}
              {field("email", "email", { autoComplete: "email" })}
            </div>
          </div>
          <div className="decl">
            <h4>{t("declTitle")}</h4>
            {(t.raw("decl") as string[]).map((p) => (
              <p key={p}>{p}</p>
            ))}
            <label className="check">
              <input name="Declaração" required type="checkbox" /> <span>{t("accept")}</span>
            </label>
          </div>
          <button className="btn btn-az" type="submit">
            {t("submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
