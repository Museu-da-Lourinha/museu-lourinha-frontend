"use client";

import { useActionState } from "react";
import { changeOwnPassword } from "@/lib/backoffice/actions";

/** Trocar a própria password (obrigatório no primeiro login e depois de um administrador a redefinir). */
export function ChangePasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(changeOwnPassword, {});
  return (
    <form action={action} className="bo-form">
      {/* Para o gestor de passwords do browser associar a nova password à conta certa. */}
      <input autoComplete="username" hidden name="username" readOnly type="email" value={email} />
      <label>
        Password atual
        <input autoComplete="current-password" name="current" required type="password" />
      </label>
      <label>
        Nova password (mínimo 10 caracteres)
        <input autoComplete="new-password" minLength={10} name="password" required type="password" />
      </label>
      <label>
        Repetir a nova password
        <input autoComplete="new-password" minLength={10} name="confirm" required type="password" />
      </label>
      {state.error && <p className="bo-msg bad" role="alert">{state.error}</p>}
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A guardar…" : "Guardar password"}
      </button>
    </form>
  );
}
