"use client";

import { useActionState, useState } from "react";
import { closeTillAction, openTillAction, tillMovementAction, type TillFormState } from "@/lib/caixa/actions";

const eur = (c: number) => (c / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

function parseEuros(v: string): number | null {
  const s = v.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

function Msg({ state }: { state: TillFormState }) {
  return (
    <>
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
    </>
  );
}

/** Abrir a caixa com o fundo inicial. */
export function TillOpenForm({ suggestedFloat }: { suggestedFloat?: number | null }) {
  const [state, action, pending] = useActionState<TillFormState, FormData>(openTillAction, {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Fundo de caixa (€) <small className="bo-muted">numerário na gaveta</small>
          <input
            defaultValue={suggestedFloat != null ? (suggestedFloat / 100).toFixed(2).replace(".", ",") : ""}
            inputMode="decimal"
            name="float"
            placeholder="0,00"
            required
          />
        </label>
        <button className="btn btn-az" disabled={pending} type="submit">
          Abrir caixa
        </button>
      </div>
      <Msg state={state} />
    </form>
  );
}

/** Entrada ou saída de numerário (ex.: reforço de trocos, pagamento a um fornecedor). */
export function TillMovementForm() {
  const [state, action, pending] = useActionState<TillFormState, FormData>(tillMovementAction, {});
  return (
    <form action={action} className="bo-form" key={state.ok ?? "f"}>
      <div className="bo-form-row">
        <label>
          Tipo
          <select defaultValue="entrada" name="kind">
            <option value="entrada">Entrada de dinheiro</option>
            <option value="saida">Saída de dinheiro</option>
          </select>
        </label>
        <label>
          Valor (€)
          <input inputMode="decimal" name="amount" placeholder="0,00" required />
        </label>
        <label>
          Motivo
          <input maxLength={200} name="reason" placeholder="Reforço de trocos, depósito no banco…" required />
        </label>
        <button className="bo-btn-sm" disabled={pending} type="submit">
          Registar
        </button>
      </div>
      <Msg state={state} />
    </form>
  );
}

/** Fecho: contagem do numerário e diferença para o esperado. */
export function TillCloseForm({ expectedCash }: { expectedCash: number }) {
  const [state, action, pending] = useActionState<TillFormState, FormData>(closeTillAction, {});
  const [counted, setCounted] = useState("");
  const c = parseEuros(counted);
  const diff = c == null ? null : c - expectedCash;
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Numerário contado (€)
          <input inputMode="decimal" name="counted" onChange={(e) => setCounted(e.target.value)} placeholder="0,00" required value={counted} />
        </label>
        <label>
          Diferença
          <output className={diff != null && diff !== 0 ? "bad" : ""}>
            {diff == null ? "—" : diff === 0 ? "Certo" : `${diff > 0 ? "+" : "−"}${eur(Math.abs(diff))} (${diff > 0 ? "a mais" : "a menos"})`}
          </output>
        </label>
      </div>
      <label>
        Nota <small className="bo-muted">opcional, ex.: explicação da diferença</small>
        <input maxLength={500} name="note" />
      </label>
      <button className="btn btn-az" disabled={pending} type="submit">
        Fechar caixa
      </button>
      <Msg state={state} />
    </form>
  );
}

export function PrintButton({ label = "Imprimir" }: { label?: string }) {
  return (
    <button className="bo-btn-sm bo-print-hide" onClick={() => window.print()} type="button">
      {label}
    </button>
  );
}
