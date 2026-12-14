"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { syncShopStockNow } from "@/lib/backoffice/shop-actions";
import { Msg } from "./Msg";

/** "Sincronizar agora": lê o stock de todos os produtos no Vendus. */
export function StockSyncButton() {
  const [state, action, pending] = useActionState<FormState, FormData>(syncShopStockNow, {});
  return (
    <form action={action} className="bo-sync">
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A sincronizar…" : "Sincronizar agora"}
      </button>
      <Msg state={state} />
    </form>
  );
}
