"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { saveShopSettings } from "@/lib/backoffice/shop-actions";
import { Pair } from "../Pair";
import { Msg } from "./Msg";

export function ShopSettingsForm({
  open,
  noticePt,
  noticeEn,
}: {
  open: boolean;
  noticePt: string | null;
  noticeEn: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveShopSettings,
    {},
  );
  return (
    <form action={action} className="bo-form">
      <label className="bo-check">
        <input defaultChecked={open} name="open" type="checkbox" /> Loja aberta
        ao público
      </label>
      <Pair
        hint="opcional · faixa no topo da loja (ex.: “Encomendas feitas até 20 de dezembro chegam antes do Natal”)"
        label="Aviso"
        name="notice"
        rows={2}
        values={{ noticePt, noticeEn }}
      />
      <Msg state={state} />
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
