"use client";

import { useActionState, useState } from "react";
import { createSchoolPrebooking } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";

/**
 * Nova pré-reserva, de escola ou de grupo (não escolar).
 * - Escola: nome da escola, email, telefone, nº de alunos, data e atividade. Ao guardar, a escola recebe
 *   um email com o link para o formulário já preenchido.
 * - Grupo (ex.: amigos): só email, telefone e nº de pessoas; não segue email.
 * Nos dois casos pode levar notas internas (passam para o pedido quando a escola envia o formulário).
 * Usado no painel lateral do calendário (a data vem do dia escolhido).
 */
export function SchoolPrebookingForm({
  activities,
  minDate,
  date,
  onDone,
  onCancel,
}: {
  activities: string[];
  minDate: string;
  /** Dia escolhido no calendário (AAAA-MM-DD). */
  date: string;
  /** Depois de criar com sucesso (recebe a mensagem a mostrar). */
  onDone?: (message: string) => void;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<"escola" | "grupo">("escola");
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await createSchoolPrebooking(prev, f);
    if (r.ok) onDone?.(r.ok);
    return r;
  }, {});
  const school = kind === "escola";

  return (
    <form action={action} className="bo-form">
      <input name="kind" type="hidden" value={kind} />
      <div aria-label="Tipo de pré-reserva" className="bo-seg" role="group">
        <button aria-pressed={school} onClick={() => setKind("escola")} type="button">
          Escola
        </button>
        <button aria-pressed={!school} onClick={() => setKind("grupo")} type="button">
          Grupo
        </button>
      </div>
      <label>
        Data da visita
        <input defaultValue={date} min={minDate} name="visitDate" required type="date" />
      </label>
      {school && (
        <label>
          Nome da escola
          <input autoComplete="off" maxLength={200} minLength={2} name="schoolName" required type="text" />
        </label>
      )}
      <label>
        {school ? "Email da escola / professor" : "Email"}
        <input autoComplete="off" maxLength={200} name="email" required type="email" />
      </label>
      <label>
        Telefone
        <input autoComplete="off" maxLength={40} name="phone" required type="tel" />
      </label>
      <label>
        {school ? "Nº de alunos" : "Nº de pessoas"}
        <input inputMode="numeric" max={1000} min={1} name="students" required type="number" />
      </label>
      {school && (
        <>
          <label>
            Atividade
            <Select
              name="activity"
              defaultValue=""
              options={[{ value: "", label: "Escolha a atividade…" }, ...activities.map((a, i) => ({ value: String(i), label: a }))]}
            />
          </label>
          <label>
            Idioma do email
            <Select
              name="locale"
              defaultValue="pt"
              options={[
                { value: "pt", label: "Português" },
                { value: "en", label: "English" },
              ]}
            />
          </label>
        </>
      )}
      <label>
        Notas internas (opcional)
        <textarea maxLength={2000} name="note" rows={3} />
      </label>
      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error}
        </p>
      )}
      <div className="bo-row-actions">
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? (school ? "A enviar…" : "A guardar…") : school ? "Criar e enviar email" : "Guardar pré-reserva"}
        </button>
        {onCancel && (
          <button className="bo-btn-sm" type="button" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
      <p className="bo-muted">
        {school ? (
          <>
            A escola recebe um email com um link para o formulário de pedido de visita, com estes dados já preenchidos. Até a escola o enviar, fica na lista
            como &quot;Pré-reserva&quot;; depois passa a pedido Pendente.
          </>
        ) : (
          <>Grupo não escolar (ex.: amigos ou família). Fica só registado no calendário e na lista; não é enviado nenhum email.</>
        )}
      </p>
    </form>
  );
}
