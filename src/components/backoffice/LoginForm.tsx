"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/lib/backoffice/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="bo-form">
      <label>
        Email
        <input autoComplete="username" name="email" required type="email" />
      </label>
      <label>
        Password
        <input autoComplete="current-password" name="password" required type="password" />
      </label>
      {state.error && <p className="bo-msg bad" role="alert">{state.error}</p>}
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A entrar…" : "Entrar"}
      </button>
      <Link href="/backoffice/password/esqueci">Esqueci-me da password</Link>
    </form>
  );
}
