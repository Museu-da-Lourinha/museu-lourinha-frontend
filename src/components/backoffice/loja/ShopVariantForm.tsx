"use client";

import { confirmDialog } from "@/components/backoffice/confirm";
import { useActionState, useRef } from "react";
import type { ShopVariant } from "@/lib/db/schema";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import {
  deleteShopVariant,
  saveShopVariant,
} from "@/lib/backoffice/shop-actions";
import { centsToInput } from "@/lib/shop/catalog";
import { Msg } from "./Msg";

/** Uma variante (editar) ou uma nova (sem `variant`). O stock de uma variante existente muda em "Acertar stock". */
export function ShopVariantForm({
  productId,
  variant: v,
}: {
  productId: string;
  variant?: ShopVariant;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, f) => {
      const r = await saveShopVariant(productId, v?.id ?? null, prev, f);
      if (r.ok && !v) form.current?.reset();
      return r;
    },
    {},
  );
  return (
    <form
      action={action}
      ref={form}
      className={`bo-ticket${v && !v.active ? " off" : ""}`}
    >
      <div className="bo-form-row">
        <label>
          Nome (PT)
          <input
            defaultValue={v?.namePt}
            name="namePt"
            placeholder="M"
            required
          />
        </label>
        <label>
          Nome (EN)
          <input defaultValue={v?.nameEn ?? ""} name="nameEn" />
        </label>
        <label>
          Referência
          <input defaultValue={v?.sku ?? ""} name="sku" />
        </label>
        <label>
          Preço próprio (€){" "}
          <small className="bo-muted">vazio = o do produto</small>
          <input
            defaultValue={centsToInput(v?.priceCents)}
            inputMode="decimal"
            name="price"
          />
        </label>
        {v ? (
          <label>
            Stock
            <input disabled value={v.stock} />
          </label>
        ) : (
          <label>
            Stock inicial
            <input defaultValue={0} min={0} name="stock" type="number" />
          </label>
        )}
        <label className="bo-check">
          <input
            defaultChecked={v?.active ?? true}
            name="active"
            type="checkbox"
          />{" "}
          À venda
        </label>
      </div>
      <div className="bo-ticket-actions">
        <button className="bo-btn-sm" disabled={pending} type="submit">
          {v ? "Guardar" : "Adicionar variante"}
        </button>
        {v && (
          <button
            className="bo-btn-sm bad"
            formAction={async () => {
              if (await confirmDialog(`Apagar a variante “${v.namePt}”?`, { confirmLabel: "Apagar" }))
                await deleteShopVariant(productId, v.id);
            }}
            type="submit"
          >
            Apagar
          </button>
        )}
        <Msg inline state={state} />
      </div>
    </form>
  );
}
