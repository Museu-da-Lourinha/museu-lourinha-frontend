"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { requestLoginLink, type LoginState } from "@/lib/socios/actions";

/** Pedido do link de acesso à área de sócio. */
export function LoginForm() {
  const t = useTranslations("SociosPage.login");
  const [state, action, pending] = useActionState<LoginState, FormData>(requestLoginLink, {});
  if (state.sent)
    return (
      <p className="socio-msg ok" role="status">
        {t("sent")}
      </p>
    );
  return (
    <form action={action} className="socio-login">
      <label>
        {t("email")}
        <input autoComplete="email" maxLength={200} name="email" required type="email" aria-invalid={state.error ? true : undefined} />
      </label>
      {state.error && (
        <p className="socio-msg bad" role="alert">
          {t("invalid")}
        </p>
      )}
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}
