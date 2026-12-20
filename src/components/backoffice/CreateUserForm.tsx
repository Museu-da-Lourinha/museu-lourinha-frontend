"use client";

import { useActionState } from "react";
import { createStaffUser } from "@/lib/backoffice/actions";
import { Select } from "@/components/backoffice/Select";

export function CreateUserForm({ canCreateDeveloper = false }: { canCreateDeveloper?: boolean }) {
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
          Password temporária (opcional)
          <input autoComplete="off" minLength={10} name="password" placeholder="Em branco = convite" type="text" />
        </label>
        <label>
          Acesso
          <Select name="role" defaultValue="user" options={[
              { value: "user", label: "Acesso por áreas" },
              { value: "admin", label: "Administração (acesso total)" },
              ...(canCreateDeveloper ? [{ value: "developer", label: "Desenvolvimento" }] : []),
            ]} />
        </label>
        <button className="btn btn-az" disabled={pending} type="submit">
          Criar conta
        </button>
      </div>
      <p className="bo-muted">
        Sem password temporária, a pessoa recebe um email para escolher a sua (válido 72 horas). Com password temporária (para quem não
        tem acesso ao email), tem de a trocar no primeiro login. Com acesso por áreas, a seguir escolhe as áreas.
      </p>
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
    </form>
  );
}
