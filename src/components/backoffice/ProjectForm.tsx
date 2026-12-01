"use client";

import { useActionState } from "react";
import type { researchProjects } from "@/lib/db/schema";
import { saveProject } from "@/lib/backoffice/research-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Pair } from "./Pair";
import { Select } from "@/components/backoffice/Select";

type P = typeof researchProjects.$inferSelect;

export function ProjectForm({ project: p }: { project?: P }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProject.bind(null, p?.id ?? null), {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Estado
          <Select name="status" defaultValue={p?.status ?? "ongoing"} options={[{ value: "ongoing", label: "A decorrer" }, { value: "past", label: "Passado" }]} />
        </label>
        <label className="bo-check">
          <input defaultChecked={p?.active ?? true} name="active" type="checkbox" /> Visível no site
        </label>
      </div>
      <Pair label="Título" name="title" values={p} />
      <Pair hint="(ex.: Sem financiamento · Financiado por …)" label="Financiamento" name="funding" values={p} />
      <Pair hint="parágrafos separados por uma linha em branco" label="Descrição" name="desc" rows={9} values={p} />
      <Pair label="Investigadores envolvidos" name="researchers" values={p} />
      <Pair label="Instituições envolvidas" name="institutions" values={p} />
      <Pair hint="(ex.: 2025 - Em curso)" label="Período de execução" name="period" values={p} />
      <Pair hint="(ex.: 119717€ · Nenhum)" label="Montante" name="amount" values={p} />
      <Pair hint="opcional · aparece em letra pequena no fim (ex.: referência do financiamento)" label="Nota de rodapé" name="footnote" rows={2} values={p} />
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : p ? "Guardar" : "Adicionar projeto"}
        </button>
      </div>
    </form>
  );
}
