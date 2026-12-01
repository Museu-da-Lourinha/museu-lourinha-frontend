"use client";

import { useActionState } from "react";
import { createStaffUser } from "@/lib/backoffice/actions";
import { Select } from "@/components/backoffice/Select";

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createStaffUser, {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Nome
          <input name="name" required />
        </label>
        <label>
          Email
          <input name="email" required type="email" />
        </label>
        <label>
          Password inicial
          <input minLength={10} name="password" required type="text" />
        </label>
        <label>
          Papel
          <Select name="role" defaultValue="user" options={[{ value: "user", label: "Receção" }, { value: "admin", label: "Administração" }]} />
        </label>
        <button className="btn btn-az" disabled={pending} type="submit">
          Criar conta
        </button>
      </div>
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
    </form>
  );
}
