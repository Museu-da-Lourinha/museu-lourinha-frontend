"use client";

import { useActionState, useState } from "react";
import { previewImport, type ImportPreview } from "@/lib/backoffice/socios-actions";
import { TIER_LABEL, type Tier } from "@/lib/socios/tiers";

/** Importar a lista de sócios (CSV): ler, rever e só depois gravar. */
export function ImportForm({ columns }: { columns: string[] }) {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [state, action, pending] = useActionState<ImportPreview, FormData>(previewImport, {});
  const good = state.rows?.filter((r) => !r.errors.length).length ?? 0;
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent("﻿" + columns.join(";") + "\n1;Maria Exemplo;maria@exemplo.pt;912345678;;Rua Exemplo 1;2530-000;Lourinhã;;Individual;2019-05-10;Ativo;2024 2025;\n")}`;

  return (
    <>
      <form action={action} className="bo-form">
        <label>
          Ficheiro CSV <small className="bo-muted">no Excel: Ficheiro → Guardar como → CSV (separado por ponto e vírgula)</small>
          <input
            accept=".csv,text/csv"
            type="file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              setFileName(f?.name ?? "");
              setCsv(f ? await f.text() : "");
            }}
          />
        </label>
        <input name="csv" type="hidden" value={csv} />
        <div className="bo-row-actions">
          <button className="btn btn-az" disabled={!csv || pending} type="submit">
            {pending ? "A ler…" : "Ler ficheiro"}
          </button>
          <a className="bo-btn-sm" download="modelo-socios.csv" href={template}>
            Descarregar modelo
          </a>
        </div>
      </form>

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
      {state.unknownColumns && state.unknownColumns.length > 0 && (
        <p className="bo-muted">Colunas ignoradas: {state.unknownColumns.join(", ")}</p>
      )}

      {state.rows && (
        <div className="bo-section">
          <h2 className="bo-h2">
            {fileName}: {state.rows.length} linha{state.rows.length === 1 ? "" : "s"}, {good} pronta{good === 1 ? "" : "s"} a importar
          </h2>
          <div className="bo-scroll">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Linha</th>
                  <th>N.º</th>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Modalidade</th>
                  <th>Estado</th>
                  <th>Quotas pagas</th>
                  <th>Problemas</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((r) => (
                  <tr key={r.line}>
                    <td className="bo-muted">{r.line}</td>
                    <td>{r.number ?? "—"}</td>
                    <td>{r.name}</td>
                    <td>{r.email ?? <span className="bo-muted">sem email</span>}</td>
                    <td>{TIER_LABEL[r.tier as Tier]}</td>
                    <td>{r.status === "ativo" ? "Ativo" : "Inativo"}</td>
                    <td>{r.years.join(", ") || "—"}</td>
                    <td>{r.errors.length ? <span className="bo-badge bad">{r.errors.join("; ")}</span> : <span className="bo-badge ok">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {good > 0 && (
            <form action={action} className="bo-row-actions" style={{ marginTop: 16 }}>
              <input name="csv" type="hidden" value={csv} />
              <input name="go" type="hidden" value="1" />
              <button className="btn btn-az" disabled={pending} type="submit">
                {pending ? "A importar…" : `Importar ${good} sócio${good === 1 ? "" : "s"}`}
              </button>
              {good < state.rows.length && <span className="bo-muted">As linhas com problemas ficam de fora: corrija-as no ficheiro e importe de novo.</span>}
            </form>
          )}
        </div>
      )}
    </>
  );
}
