"use client";

import { useActionState } from "react";
import type { LocalizedText, Product } from "@/data/bilheteira";
import { saveProduct, type FormState } from "@/lib/backoffice/catalog-actions";

const DAYS = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [0, "Dom"],
] as const;

const join = (xs: LocalizedText[] | undefined, lang: "pt" | "en", sep: string) => (xs ?? []).map((x) => x[lang] ?? "").join(sep);

/** Par de caixas PT / EN para um bloco de texto. */
function Texts({ name, label, hint, p, k, sep }: { name: string; label: string; hint: string; p?: Product; k: keyof Product; sep: string }) {
  const v = p?.[k] as LocalizedText[] | undefined;
  return (
    <div className="bo-pair">
      <span className="bo-pair-label">
        {label} <small>{hint}</small>
      </span>
      <label>
        PT
        <textarea defaultValue={join(v, "pt", sep)} name={`${name}_pt`} rows={sep === "\n" ? 4 : 6} />
      </label>
      <label>
        EN
        <textarea defaultValue={join(v, "en", sep)} name={`${name}_en`} rows={sep === "\n" ? 4 : 6} />
      </label>
    </div>
  );
}

export function ProductForm({ product: p }: { product?: Product }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct.bind(null, p?.slug ?? null), {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Nome (PT)
          <input defaultValue={p?.name.pt} name="namePt" required />
        </label>
        <label>
          Nome (EN)
          <input defaultValue={p?.name.en} name="nameEn" />
        </label>
        <label>
          Separador
          <select defaultValue={p?.group ?? "publico"} name="group">
            <option value="publico">Público em geral (compra online)</option>
            <option value="escolas">Escolas (pedido de marcação)</option>
          </select>
        </label>
        <label className="bo-check">
          <input defaultChecked={p?.active ?? true} name="active" type="checkbox" /> À venda / visível no site
        </label>
      </div>
      <div className="bo-form-row">
        <label style={{ gridColumn: "span 2" }}>
          Imagem <small className="bo-muted">caminho no site (ex.: /img/bilheteira/visita-simples.jpg)</small>
          <input defaultValue={p?.image ?? "/img/bilheteira/"} name="image" />
        </label>
      </div>

      <h3 className="bo-h3">Quando</h3>
      <div className="bo-form-row">
        <fieldset className="bo-days">
          <legend>Dias da semana</legend>
          {DAYS.map(([d, l]) => (
            <label key={d}>
              <input defaultChecked={p ? p.weekdays.includes(d) : d !== 1} name="wd" type="checkbox" value={d} /> {l}
            </label>
          ))}
        </fieldset>
        <label>
          Horários <small className="bo-muted">um por linha: 11:00 ou 10:00-13:00</small>
          <textarea defaultValue={p?.sessions.map((s) => (s.end ? `${s.start}-${s.end}` : s.start)).join("\n")} name="sessions" required rows={3} />
        </label>
        <label>
          Lotação por sessão <small className="bo-muted">vazio = sem limite</small>
          <input defaultValue={p?.capacity ?? ""} min={1} name="capacity" type="number" />
        </label>
        <label>
          Antecedência mínima (dias)
          <input defaultValue={p?.leadDays ?? 0} min={0} name="leadDays" type="number" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Duração mín.
          <input defaultValue={p?.duration?.min ?? ""} min={1} name="durMin" type="number" />
        </label>
        <label>
          Duração máx.
          <input defaultValue={p?.duration?.max ?? ""} min={1} name="durMax" type="number" />
        </label>
        <label>
          Unidade
          <select defaultValue={p?.duration?.unit ?? "h"} name="durUnit">
            <option value="min">minutos</option>
            <option value="h">horas</option>
            <option value="d">dias</option>
          </select>
        </label>
      </div>

      <h3 className="bo-h3">Textos</h3>
      <Texts hint="parágrafos separados por uma linha em branco" k="description" label="Apresentação" name="description" p={p} sep={"\n\n"} />
      <Texts hint="um por linha" k="highlights" label="Destaques" name="highlights" p={p} sep={"\n"} />
      <Texts hint="parágrafos separados por uma linha em branco" k="details" label="Sobre a visita" name="details" p={p} sep={"\n\n"} />
      <Texts hint="parágrafos separados por uma linha em branco" k="info" label="Informação importante" name="info" p={p} sep={"\n\n"} />
      <Texts hint="parágrafos separados por uma linha em branco" k="bring" label="O que levar" name="bring" p={p} sep={"\n\n"} />

      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : p ? "Guardar alterações" : "Criar visita"}
        </button>
      </div>
    </form>
  );
}
