"use client";

import { useActionState } from "react";
import type { ShopCollection } from "@/lib/db/schema";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { saveShopCollection } from "@/lib/backoffice/shop-actions";
import { AREAS } from "@/lib/shop/catalog";
import { ImageField } from "../ImageField";
import { Pair } from "../Pair";
import { Select } from "../Select";
import { Msg } from "./Msg";

export function ShopCollectionForm({
  collection: c,
}: {
  collection?: ShopCollection;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveShopCollection.bind(null, c?.id ?? null),
    {},
  );
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Cor
          <Select defaultValue={c?.area ?? ""} name="area" options={AREAS} />
        </label>
        <label>
          Endereço <small className="bo-muted">(opcional)</small>
          <input defaultValue={c?.slug} name="slug" />
        </label>
        <label className="bo-check">
          <input
            defaultChecked={c?.active ?? true}
            name="active"
            type="checkbox"
          />{" "}
          Visível na loja
        </label>
      </div>
      <Pair label="Nome" name="name" values={c} />
      <Pair label="Texto" name="desc" rows={3} values={c} />
      <ImageField
        aspect="4 / 3"
        label="Imagem"
        name="image"
        optional
        value={c?.image}
      />
      <Msg state={state} />
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : c ? "Guardar" : "Criar coleção"}
        </button>
      </div>
    </form>
  );
}
