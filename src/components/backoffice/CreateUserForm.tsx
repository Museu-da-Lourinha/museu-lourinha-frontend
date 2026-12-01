"use client";

import { useActionState } from "react";
import { createStaffUser } from "@/lib/backoffice/actions";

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
          <select defaultValue="user" name="role">
            <option value="user">Receção</option>
            <option value="admin">Administração</option>
          </select>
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
