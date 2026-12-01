"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

type Props = {
  /** Nome do campo com o caminho (o ficheiro vai em `${name}File`, a remoção em `${name}Remove`). */
  name: string;
  label: string;
  value?: string | null;
  /** Proporção da pré-visualização, como aparece no site (ex.: "4 / 3"). */
  aspect?: string;
  /** Pode ficar sem imagem (mostra a opção "Remover"). */
  optional?: boolean;
  hint?: string;
};

/**
 * Imagem com carregamento: pré-visualização, escolher um ficheiro do computador
 * (é reduzido e comprimido no servidor) e, em alternativa, um caminho já existente.
 * O servidor lê-o com imageFromForm (src/lib/backoffice/image-field.ts).
 */
export function ImageField({ name, label, value, aspect = "4 / 3", optional, hint }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const src = removed ? null : (preview ?? value ?? null);

  return (
    <div className="bo-photo-row bo-image-field">
      <div className="bo-photo" style={{ aspectRatio: aspect }}>
        {src ? <img alt="" src={src} /> : <span>Sem imagem</span>}
      </div>
      <div className="bo-form" style={{ alignContent: "start" }}>
        <label>
          {value ? `Trocar ${label.toLowerCase()}` : label}{" "}
          <small className="bo-muted">{hint ?? "JPG, PNG ou WebP · é reduzida e comprimida automaticamente"}</small>
          <input
            accept="image/jpeg,image/png,image/webp,image/heic"
            name={`${name}File`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              setPreview(file ? URL.createObjectURL(file) : null);
              if (file) setRemoved(false);
            }}
            type="file"
          />
        </label>
        {optional && value && (
          <label className="bo-check">
            <input name={`${name}Remove`} type="checkbox" checked={removed} onChange={(e) => setRemoved(e.target.checked)} /> Remover a imagem
          </label>
        )}
        <details>
          <summary className="bo-muted">Ou usar uma imagem que já está no site (caminho)</summary>
          <input aria-label={`${label}: caminho`} defaultValue={value ?? ""} name={name} placeholder="/img/…" style={{ marginTop: 8, width: "100%" }} />
        </details>
      </div>
    </div>
  );
}
