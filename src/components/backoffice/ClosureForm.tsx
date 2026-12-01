"use client";

import { useActionState } from "react";
import { addClosure, type FormState } from "@/lib/backoffice/catalog-actions";

export function ClosureForm({ products }: { products: { slug: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addClosure, {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          De
          <input name="from" required type="date" />
        </label>
        <label>
          Até <small className="bo-muted">(opcional)</small>
          <input name="to" type="date" />
        </label>
        <label>
          Visita
          <select defaultValue="" name="product">
            <option value="">Todas (Museu fechado)</option>
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Só a sessão das <small className="bo-muted">(vazio = dia todo)</small>
          <input name="session" placeholder="10:00" />
        </label>
        <label>
          Motivo
          <input name="reason" placeholder="Obras, evento, …" />
        </label>
        <button className="btn btn-az" disabled={pending} type="submit">
          Fechar
        </button>
      </div>
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
    </form>
  );
}
