"use client";

import { useActionState } from "react";
import { createSchoolPrebooking } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";

/**
 * Nova pré-reserva: email, telefone, nº de alunos, data e atividade. Ao guardar,
 * a escola recebe um email com o link para o formulário já preenchido.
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
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await createSchoolPrebooking(prev, f);
    if (r.ok) onDone?.(r.ok);
    return r;
  }, {});

  return (
    <form action={action} className="bo-form">
      <label>
        Data da visita
        <input defaultValue={date} min={minDate} name="visitDate" required type="date" />
      </label>
      <label>
        Email da escola / professor
        <input autoComplete="off" maxLength={200} name="email" required type="email" />
      </label>
      <label>
        Telefone
        <input autoComplete="off" maxLength={40} name="phone" required type="tel" />
      </label>
      <label>
        Nº de alunos
        <input inputMode="numeric" max={1000} min={1} name="students" required type="number" />
      </label>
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
      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error}
        </p>
      )}
      <div className="bo-row-actions">
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A enviar…" : "Criar e enviar email"}
        </button>
        {onCancel && (
          <button className="bo-btn-sm" type="button" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
      <p className="bo-muted">
        A escola recebe um email com um link para o formulário de pedido de visita, com estes dados já preenchidos. Até a escola o enviar, fica na lista
        como &quot;Pré-reserva&quot;; depois passa a pedido Pendente.
      </p>
    </form>
  );
}
