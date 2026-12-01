"use client";

import { useActionState } from "react";
import type { siteHighlights } from "@/lib/db/schema";
import { saveHighlight } from "@/lib/backoffice/site-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

type H = typeof siteHighlights.$inferSelect;

function Pair({ name, label, h, area }: { name: string; label: string; h?: H; area?: boolean }) {
  const v = (lang: "Pt" | "En") => ((h as Record<string, unknown> | undefined)?.[`${name}${lang}`] as string | null) ?? "";
  return (
    <div className="bo-pair">
      <span className="bo-pair-label">{label}</span>
      <label>
        PT
        {area ? <textarea defaultValue={v("Pt")} name={`${name}Pt`} rows={4} /> : <input defaultValue={v("Pt")} name={`${name}Pt`} />}
      </label>
      <label>
        EN
        {area ? <textarea defaultValue={v("En")} name={`${name}En`} rows={4} /> : <input defaultValue={v("En")} name={`${name}En`} />}
      </label>
    </div>
  );
}

export function HighlightForm({ highlight: h }: { highlight?: H }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHighlight.bind(null, h?.id ?? null), {});
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label className="bo-check">
          <input defaultChecked={h?.enabled ?? false} name="enabled" type="checkbox" /> Ligado (aparece no site)
        </label>
        <label>
          Desde <small className="bo-muted">(opcional)</small>
          <input defaultValue={h?.startsOn ?? ""} name="startsOn" type="date" />
        </label>
        <label>
          Até <small className="bo-muted">(opcional)</small>
          <input defaultValue={h?.endsOn ?? ""} name="endsOn" type="date" />
        </label>
      </div>
      <Pair h={h} label="Título" name="title" />
      <Pair area h={h} label="Texto" name="text" />
      <Pair h={h} label="Etiqueta por cima do título (vazio = “Destaque”)" name="eyebrow" />
      <Pair h={h} label="Texto do botão (vazio = “Saber mais”)" name="ctaText" />
      <div className="bo-form-row">
        <label>
          Ligação do botão <small className="bo-muted">caminho do site (ex.: /visitar#horarios) ou https://…</small>
          <input defaultValue={h?.ctaLink ?? ""} name="ctaLink" />
        </label>
        <label>
          Imagem <small className="bo-muted">(opcional) ex.: /img/hero-paleo.jpg</small>
          <input defaultValue={h?.image ?? ""} name="image" />
        </label>
      </div>
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : h ? "Guardar" : "Criar destaque"}
        </button>
      </div>
    </form>
  );
}
