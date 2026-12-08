"use client";

import { useActionState } from "react";
import { addQuota } from "@/lib/backoffice/socios-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";
import { QUOTA_METHODS } from "@/lib/socios/tiers";

/** Registar uma quota paga na receção, por transferência, etc. */
export function QuotaForm({ memberId, year, amount, today }: { memberId: string; year: number; amount: string; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addQuota.bind(null, memberId), {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Ano
          <input defaultValue={year} max={2100} min={1990} name="year" required type="number" />
        </label>
        <label>
          Valor (€)
          <input defaultValue={amount} inputMode="decimal" name="amount" required />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Forma de pagamento
          <Select
            name="method"
            defaultValue="rececao"
            options={QUOTA_METHODS.filter(([v]) => v !== "online" && v !== "importacao").map(([value, label]) => ({ value, label }))}
          />
        </label>
        <label>
          Data
          <input defaultValue={today} name="paidOn" required type="date" />
        </label>
      </div>
      <label>
        Nota <small className="bo-muted">opcional (ex.: n.º do recibo)</small>
        <input maxLength={300} name="note" />
      </label>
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
      <div className="bo-row-actions">
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A registar…" : "Registar pagamento"}
        </button>
      </div>
    </form>
  );
}
