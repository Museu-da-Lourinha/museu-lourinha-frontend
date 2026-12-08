"use client";

import { useActionState } from "react";
import type { ShopCategory } from "@/lib/db/schema";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { saveShopCategory } from "@/lib/backoffice/shop-actions";
import { AREAS } from "@/lib/shop/catalog";
import { ImageField } from "../ImageField";
import { Pair } from "../Pair";
import { Select } from "../Select";
import { Msg } from "./Msg";

export function ShopCategoryForm({
  category: c,
  parents,
  parentId,
}: {
  category?: ShopCategory;
  parents: ShopCategory[];
  parentId?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveShopCategory.bind(null, c?.id ?? null),
    {},
  );
  const isSub = !!(c?.parentId ?? parentId);
  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Dentro de
          <Select
            defaultValue={c?.parentId ?? parentId ?? ""}
            name="parentId"
            options={[
              { value: "", label: "— Categoria principal —" },
              ...parents
                .filter((x) => x.id !== c?.id)
                .map((x) => ({ value: x.id, label: x.namePt })),
            ]}
          />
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
          Mostrar no menu da loja
        </label>
      </div>
      <Pair label="Nome" name="name" values={c} />
      {!isSub && (
        <>
          <Pair
            hint="aparece por baixo do banner da categoria"
            label="Introdução"
            name="intro"
            rows={3}
            values={c}
          />
          <label>
            Cor
            <Select defaultValue={c?.area ?? ""} name="area" options={AREAS} />
          </label>
          <ImageField
            aspect="21 / 9"
            label="Banner"
            name="banner"
            optional
            value={c?.banner}
          />
        </>
      )}
      <Msg state={state} />
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : c ? "Guardar" : "Criar"}
        </button>
      </div>
    </form>
  );
}
