"use client";

import { useActionState, useState } from "react";
import type { museumStaff } from "@/lib/db/schema";
import { saveStaff } from "@/lib/backoffice/staff-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { initialsOf } from "@/lib/site/initials";
import { Pair } from "./Pair";

type S = typeof museumStaff.$inferSelect;

export function StaffForm({ person: p }: { person?: S }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStaff.bind(null, p?.id ?? null), {});
  const [name, setName] = useState(p?.name ?? "");
  const [initials, setInitials] = useState(p?.initials ?? "");
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Nome
          <input name="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Iniciais <small className="bo-muted">vazio = {initialsOf(name) || "automáticas"}</small>
          <input maxLength={3} name="initials" placeholder={initialsOf(name)} value={initials} onChange={(e) => setInitials(e.target.value)} />
        </label>
        <label className="bo-check">
          <input defaultChecked={p?.active ?? true} name="active" type="checkbox" /> Visível no site
        </label>
      </div>
      <Pair label="Função" hint="(ex.: Coordenadora Operacional | Museóloga)" values={p} name="role" />
      <div className="member bo-member-preview" aria-hidden="true">
        <span className="ini">{(initials || initialsOf(name)).toUpperCase()}</span>
        <b>{name || "Nome"}</b>
      </div>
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
          {pending ? "A guardar…" : p ? "Guardar" : "Adicionar"}
        </button>
      </div>
    </form>
  );
}
