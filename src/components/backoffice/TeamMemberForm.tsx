/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useState } from "react";
import type { teamMembers } from "@/lib/db/schema";
import { saveTeamMember } from "@/lib/backoffice/team-actions";
import type { FormState } from "@/lib/backoffice/catalog-actions";

type M = typeof teamMembers.$inferSelect;

const POSITIONS: [string, string][] = [
  ["", "Centro (normal)"],
  ["top", "Topo (cabeça mais acima)"],
  ["center 25%", "Ligeiramente acima"],
  ["bottom", "Base"],
];

function Pair({ name, label, hint, m, rows }: { name: string; label: string; hint?: string; m?: M; rows?: number }) {
  const v = (l: "Pt" | "En") => ((m as Record<string, unknown> | undefined)?.[`${name}${l}`] as string | null) ?? "";
  return (
    <div className="bo-pair">
      <span className="bo-pair-label">
        {label} {hint && <small>{hint}</small>}
      </span>
      {(["Pt", "En"] as const).map((l) => (
        <label key={l}>
          {l.toUpperCase()}
          {rows ? <textarea defaultValue={v(l)} name={`${name}${l}`} rows={rows} /> : <input defaultValue={v(l)} name={`${name}${l}`} />}
        </label>
      ))}
    </div>
  );
}

export function TeamMemberForm({ member: m }: { member?: M }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTeamMember.bind(null, m?.id ?? null), {});
  const [preview, setPreview] = useState<string | null>(null);
  const [position, setPosition] = useState(m?.photoPosition ?? "");
  const src = preview ?? m?.photo ?? null;

  return (
    <form action={action} className="bo-form">
      <div className="bo-photo-row">
        <div className="bo-photo">
          {src ? <img alt="" src={src} style={{ objectPosition: position || undefined }} /> : <span>Sem fotografia</span>}
        </div>
        <div className="bo-form" style={{ alignContent: "start" }}>
          <label>
            {m?.photo ? "Trocar fotografia" : "Fotografia"} <small className="bo-muted">JPG, PNG ou WebP · é reduzida automaticamente</small>
            <input
              accept="image/jpeg,image/png,image/webp,image/heic"
              name="photo"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setPreview(file ? URL.createObjectURL(file) : null);
              }}
              type="file"
            />
          </label>
          <label>
            Enquadramento da fotografia
            <select name="photoPosition" onChange={(e) => setPosition(e.target.value)} value={position}>
              {POSITIONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="bo-check">
            <input defaultChecked={m?.active ?? true} name="active" type="checkbox" /> Visível no site
          </label>
        </div>
      </div>
      <Pair label="Nome" m={m} name="name" />
      <Pair label="Função" hint="(ex.: INVESTIGADOR COLABORADOR)" m={m} name="role" />
      <Pair hint="uma linha por linha (país · cargo, instituição…)" label="Afiliação" m={m} name="aff" rows={3} />
      <Pair hint="parágrafos separados por uma linha em branco · emails e https://… viram ligações" label="Biografia" m={m} name="bio" rows={9} />
      {state.error && <p className="bo-msg bad">{state.error}</p>}
      {state.ok && <p className="bo-msg ok">{state.ok}</p>}
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : m ? "Guardar" : "Adicionar à equipa"}
        </button>
      </div>
    </form>
  );
}
