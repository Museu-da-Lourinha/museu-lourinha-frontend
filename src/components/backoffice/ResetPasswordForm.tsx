"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetStaffPasswordWithToken } from "@/lib/backoffice/actions";

/** Nova password a partir do link do email. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetStaffPasswordWithToken, {});
  return (
    <form action={action} className="bo-form">
      <input name="token" type="hidden" value={token} />
      <label>
        Nova password (mínimo 10 caracteres)
        <input autoComplete="new-password" minLength={10} name="password" required type="password" />
      </label>
      <label>
        Repetir a nova password
        <input autoComplete="new-password" minLength={10} name="confirm" required type="password" />
      </label>
      {state.error && (
        <p className="bo-msg bad" role="alert">
          {state.error} {state.error.includes("Peça") && <Link href="/backoffice/password/esqueci">Pedir novo link</Link>}
        </p>
      )}
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A guardar…" : "Guardar password"}
      </button>
    </form>
  );
}
