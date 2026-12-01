"use client";

import { useActionState, useState } from "react";
import type { gealDocuments } from "@/lib/db/schema";
import { saveDocument } from "@/lib/backoffice/geal-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { uploadPdf } from "@/lib/backoffice/upload-file";
import { Pair } from "./Pair";

type D = typeof gealDocuments.$inferSelect;

/** Documento da Assembleia Geral: ano, grupo, nome e PDF (carregado diretamente). */
export function DocumentForm({ doc: d, groups, ok }: { doc?: D; groups: { pt: string; en: string | null }[]; ok?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDocument.bind(null, d?.id ?? null), ok ? { ok: "Documento adicionado. Já aparece no site." } : {});
  const [file, setFile] = useState(d?.file ?? "");
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [groupEn, setGroupEn] = useState(d?.groupEn ?? "");

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUploadError("");
    setProgress(0);
    try {
      const url = await uploadPdf(f, "geal", setProgress);
      setFile(url);
      setFileName(f.name);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Falha no carregamento.");
    }
    setProgress(null);
  };

  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Ano
          <input defaultValue={d?.year ?? new Date().getFullYear()} inputMode="numeric" max={2100} min={1980} name="year" required type="number" />
        </label>
        <label className="bo-check">
          <input defaultChecked={d?.active ?? true} name="active" type="checkbox" /> Visível no site
        </label>
      </div>
      <div className="bo-pair">
        <span className="bo-pair-label">
          Grupo <small>(escreva ou escolha um existente, ex.: Plano Anual de Atividades e Orçamento)</small>
        </span>
        <label>
          PT
          <input
            defaultValue={d?.groupPt ?? ""}
            list="geal-groups"
            name="groupPt"
            required
            onChange={(e) => {
              const g = groups.find((x) => x.pt === e.target.value);
              if (g?.en && !groupEn) setGroupEn(g.en);
            }}
          />
          <datalist id="geal-groups">
            {groups.map((g) => (
              <option key={g.pt} value={g.pt} />
            ))}
          </datalist>
        </label>
        <label>
          EN
          <input name="groupEn" value={groupEn} onChange={(e) => setGroupEn(e.target.value)} />
        </label>
      </div>
      <Pair label="Nome do documento" hint="(ex.: Convocatória · Relatório Anual de Atividades 2025)" values={d} name="label" />

      <div className="bo-pdf">
        <span className="bo-pair-label">
          PDF <small>até 50 MB</small>
        </span>
        {file && (
          <p className="bo-pdf-current">
            <a href={file} rel="noreferrer" target="_blank">
              {fileName || decodeURIComponent(file.split("/").pop() ?? "documento.pdf")} ↗
            </a>
          </p>
        )}
        <label className="bo-pdf-pick">
          {file ? "Trocar o PDF" : "Escolher o PDF"}
          <input accept="application/pdf" type="file" onChange={(e) => onFile(e.target.files?.[0])} disabled={progress !== null} />
        </label>
        {progress !== null && (
          <p className="bo-muted" role="status">
            A carregar… {progress}%
          </p>
        )}
        {uploadError && (
          <p className="bo-msg bad" role="alert">
            {uploadError}
          </p>
        )}
        <input type="hidden" name="file" value={file} readOnly />
      </div>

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
      <div>
        <button className="btn btn-az" disabled={pending || progress !== null} type="submit">
          {pending ? "A guardar…" : d ? "Guardar" : "Adicionar"}
        </button>
      </div>
    </form>
  );
}
