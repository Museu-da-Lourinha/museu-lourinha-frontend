"use client";

import { confirmDialog } from "@/components/backoffice/confirm";
import { useActionState } from "react";
import type { Ticket } from "@/data/bilheteira";
import { deleteTicket, saveTicket, type FormState } from "@/lib/backoffice/catalog-actions";

/** Um tipo de bilhete (editar) ou um novo (sem `ticket`). */
export function TicketForm({
  productSlug,
  ticket: t,
  sort,
  others = [],
}: {
  productSlug: string;
  ticket?: Ticket;
  sort: number;
  /** Bilhetes individuais da mesma visita (para pacotes e preço de grupo). */
  others?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTicket.bind(null, productSlug, t?.id ?? null), {});
  return (
    <form action={action} className={`bo-ticket${t && t.active === false ? " off" : ""}`}>
      <div className="bo-form-row">
        <label>
          Nome (PT)
          <input defaultValue={t?.name.pt} name="namePt" required />
        </label>
        <label>
          Nome (EN)
          <input defaultValue={t?.name.en} name="nameEn" />
        </label>
        <label>
          Nota (PT)
          <input defaultValue={t?.note?.pt} name="notePt" />
        </label>
        <label>
          Nota (EN)
          <input defaultValue={t?.note?.en} name="noteEn" />
        </label>
      </div>
      <div className="bo-form-row">
        <label>
          Preço (€)
          <input defaultValue={t ? (t.priceCents / 100).toFixed(2).replace(".", ",") : ""} inputMode="decimal" name="price" required />
        </label>
        <label>
          Mín. por compra
          <input defaultValue={t?.minQty ?? 1} min={1} name="minQty" type="number" />
        </label>
        <label>
          Máx. por compra
          <input defaultValue={t?.maxQty ?? 20} min={1} name="maxQty" type="number" />
        </label>
        <label title="Quantas pessoas um bilhete ocupa (ex.: família 2+2 = 4)">
          Pessoas por bilhete
          <input defaultValue={t?.seats ?? 1} min={1} name="seats" type="number" />
        </label>
        <label>
          Ordem
          <input defaultValue={sort} name="sort" type="number" />
        </label>
        <label className="bo-check">
          <input defaultChecked={t?.active ?? true} name="active" type="checkbox" /> À venda
        </label>
        <label className="bo-check">
          <input defaultChecked={t?.requiresId ?? false} name="requiresId" type="checkbox" /> Pede comprovativo na receção
        </label>
      </div>
      {others.length > 0 && (
        <details className="bo-ticket-smart" open={!!(t?.covers || t?.groupOf)}>
          <summary>Escolha automática (pacote ou preço de grupo)</summary>
          <p className="bo-muted">
            Com pacotes ou preço de grupo, o cliente diz só quem vem e o site escolhe os bilhetes mais baratos. Deixe tudo a 0 num
            bilhete individual.
          </p>
          <div className="bo-form-row">
            <span className="bo-muted">Pacote: inclui</span>
            {others.map((o) => (
              <label key={o.id}>
                {o.name}
                <input defaultValue={t?.covers?.[o.id] ?? 0} min={0} name={`cover_${o.id}`} type="number" />
              </label>
            ))}
          </div>
          <div className="bo-form-row">
            <label className="bo-check">
              <input defaultChecked={!!t?.groupOf} name="isGroup" type="checkbox" /> Preço de grupo, a partir do mínimo por compra, para:
            </label>
            {others.map((o) => (
              <label className="bo-check" key={o.id}>
                <input defaultChecked={t?.groupOf?.includes(o.id) ?? false} name="groupOf" type="checkbox" value={o.id} /> {o.name}
              </label>
            ))}
          </div>
        </details>
      )}
      <div className="bo-ticket-actions">
        <button className="bo-btn-sm" disabled={pending} type="submit">
          {t ? "Guardar" : "Adicionar bilhete"}
        </button>
        {t && (
          <button
            className="bo-btn-sm bad"
            formAction={async () => {
              if (await confirmDialog("Apagar este bilhete? Se já tiver vendas, fica só desativado.", { confirmLabel: "Apagar" })) await deleteTicket(productSlug, t.id);
            }}
            type="submit"
          >
            Apagar
          </button>
        )}
        {state.error && <span className="bo-msg bad">{state.error}</span>}
        {state.ok && <span className="bo-msg ok">{state.ok}</span>}
      </div>
    </form>
  );
}
