/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useState } from "react";
import type { publications } from "@/lib/db/schema";
import { savePublication } from "@/lib/backoffice/research-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { Select } from "@/components/backoffice/Select";

type P = typeof publications.$inferSelect;

export function PublicationForm({ publication: p, kind: initialKind }: { publication?: P; kind: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePublication.bind(null, p?.id ?? null), {});
  const [kind, setKind] = useState(initialKind);
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const cover = preview ?? (remove ? null : p?.cover);

  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Tipo
          <Select name="kind" value={kind} onChange={setKind} options={[{ value: "article", label: "Artigo ou dataset" }, { value: "book", label: "Livro ou capítulo" }]} />
        </label>
        <label>
          Ano
          <input defaultValue={p?.year ?? new Date().getFullYear()} inputMode="numeric" max={2100} min={1900} name="year" required type="number" />
        </label>
        <label className="bo-check">
          <input defaultChecked={p?.active ?? true} name="active" type="checkbox" /> Visível no site
        </label>
      </div>
      <label>
        Referência <small className="bo-muted">autores (ano). título. revista, volume, páginas. — tal como deve aparecer no site</small>
        <textarea defaultValue={p?.citation ?? ""} name="citation" required rows={5} />
      </label>
      <label>
        Ligação <small className="bo-muted">opcional · DOI ou página (https://…); no site aparece “{kind === "book" ? "Ver livro" : "Ver artigo"}”</small>
        <input defaultValue={p?.url ?? ""} name="url" placeholder="https://doi.org/…" type="url" />
      </label>
      {kind === "book" && (
        <div className="bo-photo-row">
          <div className="bo-photo bo-cover-box">{cover ? <img alt="" src={cover} /> : <span>Sem capa</span>}</div>
          <div className="bo-form" style={{ alignContent: "start" }}>
            <label>
              {p?.cover ? "Trocar capa" : "Capa"} <small className="bo-muted">opcional · JPG, PNG ou WebP · é reduzida automaticamente</small>
              <input
                accept="image/jpeg,image/png,image/webp,image/heic"
                name="cover"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setPreview(file ? URL.createObjectURL(file) : null);
                }}
                type="file"
              />
            </label>
            {p?.cover && (
              <label className="bo-check">
                <input checked={remove} name="removeCover" onChange={(e) => setRemove(e.target.checked)} type="checkbox" /> Retirar a capa
              </label>
            )}
          </div>
        </div>
      )}
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : p ? "Guardar" : "Adicionar"}
        </button>
      </div>
    </form>
  );
}
