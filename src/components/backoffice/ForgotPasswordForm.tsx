"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestStaffPasswordReset } from "@/lib/backoffice/actions";

/** Pedido do link para repor a password (a resposta é igual exista ou não a conta). */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestStaffPasswordReset, {});
  if (state.sent)
    return (
      <div className="bo-form">
        <p className="bo-msg ok" role="status">
          Se este email tiver uma conta no backoffice, vai receber dentro de minutos um link para escolher uma nova password. O link é
          válido durante 1 hora. Veja também a pasta de spam.
        </p>
        <Link href="/backoffice/login">← Voltar ao login</Link>
      </div>
    );
  return (
    <form action={action} className="bo-form">
      <label>
        Email
        <input autoComplete="username" name="email" required type="email" />
      </label>
      {state.error && <p className="bo-msg bad" role="alert">{state.error}</p>}
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A enviar…" : "Enviar link"}
      </button>
      <Link href="/backoffice/login">← Voltar ao login</Link>
    </form>
  );
}
