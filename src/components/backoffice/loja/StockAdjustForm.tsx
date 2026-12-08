"use client";

import { useActionState, useRef, useState } from "react";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { adjustShopStock } from "@/lib/backoffice/shop-actions";
import { STOCK_REASONS } from "@/lib/shop/catalog";
import { Select } from "../Select";
import { Msg } from "./Msg";

/** Entrada, venda na loja física, quebra ou acerto (stock contado). Fica no histórico. */
export function StockAdjustForm({
  productId,
  variantId,
  compact,
}: {
  productId: string;
  variantId: string | null;
  compact?: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [reason, setReason] = useState(STOCK_REASONS[0].value);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, f) => {
      const r = await adjustShopStock(productId, variantId, prev, f);
      if (r.ok) form.current?.reset();
      return r;
    },
    {},
  );
  const isSet = reason === "acerto";
  return (
    <form
      action={action}
      className={`bo-stock-form${compact ? " compact" : ""}`}
      ref={form}
    >
      <label>
        {!compact && "Motivo"}
        <Select
          aria-label="Motivo"
          name="reason"
          onChange={setReason}
          options={STOCK_REASONS.map((r) => ({
            value: r.value,
            label: r.label,
          }))}
          value={reason}
        />
      </label>
      <label>
        {!compact && (isSet ? "Stock contado" : "Quantidade")}
        <input
          aria-label={isSet ? "Stock contado" : "Quantidade"}
          inputMode="numeric"
          min={0}
          name="qty"
          placeholder={isSet ? "contado" : "qtd."}
          required
          type="number"
        />
      </label>
      {!compact && (
        <label>
          Nota <small className="bo-muted">(opcional)</small>
          <input maxLength={200} name="note" />
        </label>
      )}
      <button className="bo-btn-sm" disabled={pending} type="submit">
        {pending ? "…" : "Aplicar"}
      </button>
      <Msg inline state={state} />
    </form>
  );
}
