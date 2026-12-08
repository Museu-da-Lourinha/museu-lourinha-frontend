"use client";

import { useActionState, useRef, useState } from "react";
import { CalendarDialog } from "@/components/backoffice/CalendarDialog";
import { createSchoolPrebooking } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";

/**
 * Nova pré-reserva: email, telefone, nº de alunos, data e atividade. Ao guardar,
 * a escola recebe um email com o link para o formulário já preenchido.
 */
export function SchoolPrebookingForm({
  activities,
  minDate,
  onDone,
}: {
  activities: string[];
  minDate: string;
  /** Chamado depois de criar com sucesso (ex.: fechar o modal). */
  onDone?: () => void;
}) {
  // Depois de criar, o formulário é montado de novo (limpa também as listas de escolha).
  const [round, setRound] = useState(0);
  const dateRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, f) => {
    const r = await createSchoolPrebooking(prev, f);
    if (r.ok) {
      setRound((n) => n + 1);
      onDone?.();
    }
    return r;
  }, {});

  return (
    <form key={round} action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Email da escola / professor
          <input autoComplete="off" maxLength={200} name="email" required type="email" />
        </label>
        <label>
          Telefone
          <input autoComplete="off" maxLength={40} name="phone" required type="tel" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Nº de alunos
          <input inputMode="numeric" max={1000} min={1} name="students" required type="number" />
        </label>
        <div className="bo-date-cal">
          <label>
            Data da visita
            <input ref={dateRef} min={minDate} name="visitDate" required type="date" />
          </label>
          <CalendarDialog
            label="Ver calendário e marés"
            className="bo-btn-sm"
            initialDate={() => dateRef.current?.value || undefined}
            onPick={(d) => {
              if (dateRef.current) dateRef.current.value = d;
            }}
          />
        </div>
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
      </div>
      <label>
        Atividade
        <Select
          name="activity"
          defaultValue=""
          options={[{ value: "", label: "Escolha a atividade…" }, ...activities.map((a, i) => ({ value: String(i), label: a }))]}
        />
      </label>
      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="bo-msg ok" role="status">
          {state.ok}
        </p>
      )}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A enviar…" : "Criar e enviar email"}
        </button>
      </div>
      <p className="bo-muted">
        A escola recebe um email com um link para o formulário de pedido de visita, com estes dados já preenchidos. Até a escola o enviar, fica nesta lista como
        &quot;Pré-reserva&quot;; depois passa a pedido Pendente.
      </p>
    </form>
  );
}
