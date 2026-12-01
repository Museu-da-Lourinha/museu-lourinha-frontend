"use client";

import { useActionState } from "react";
import type { SchoolVisit } from "@/lib/db/schema";
import { updateSchoolVisit } from "@/lib/backoffice/school-visit-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

const STATUS = [
  ["pendente", "Pendente (por tratar)"],
  ["confirmada", "Confirmada"],
  ["recusada", "Recusada"],
  ["cancelada", "Cancelada"],
] as const;

/** Estado, data/horas (se a visita mudar) e notas internas de um pedido. */
export function SchoolVisitForm({ visit: v }: { visit: SchoolVisit }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSchoolVisit.bind(null, v.id), {});
  return (
    <form action={action} className="bo-form">
      <label>
        Estado
        <select defaultValue={v.status} name="status">
          {STATUS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div className="bo-form-row">
        <label>
          Data
          <input defaultValue={v.visitDate} name="visitDate" required type="date" />
        </label>
        <label>
          Chegada
          <input defaultValue={v.arrival} name="arrival" required type="time" />
        </label>
        <label>
          Fim
          <input defaultValue={v.endTime} name="endTime" required type="time" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Alunos
          <input defaultValue={v.students} min={1} name="students" required type="number" />
        </label>
        <label>
          Acompanhantes
          <input defaultValue={v.companions} min={0} name="companions" required type="number" />
        </label>
      </div>
      <label>
        Notas internas <small className="bo-muted">só para a equipa (ex.: guia, preço combinado, contactos feitos)</small>
        <textarea defaultValue={v.notes ?? ""} name="notes" rows={5} />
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
          {pending ? "A guardar…" : "Guardar"}
        </button>
      </div>
      <p className="bo-muted">A mudança de estado não envia email à escola: confirme ou recuse por email ou telefone (os contactos estão ao lado).</p>
    </form>
  );
}
