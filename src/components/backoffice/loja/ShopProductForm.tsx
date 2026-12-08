"use client";

import { useActionState, useState } from "react";
import type { ShopCollection, ShopProduct, ShopSpec } from "@/lib/db/schema";
import type { CategoryNode } from "@/lib/backoffice/shop-queries";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { saveShopProduct } from "@/lib/backoffice/shop-actions";
import { centsToInput, VAT_RATES } from "@/lib/shop/catalog";
import { Pair } from "../Pair";
import { Select } from "../Select";
import { Msg } from "./Msg";

type Props = {
  product?: ShopProduct;
  catIds?: string[];
  collIds?: string[];
  tree: CategoryNode[];
  collections: ShopCollection[];
  hasVariants?: boolean;
};

type Row = ShopSpec & { key: number };
let nextKey = 0;
const row = (s: ShopSpec = { kPt: "", vPt: "" }): Row => ({
  ...s,
  key: nextKey++,
});

/** Produto da loja: textos PT/EN, preço e promoção, IVA, referências, categorias, coleções e características. */
export function ShopProductForm({
  product: p,
  catIds = [],
  collIds = [],
  tree,
  collections,
  hasVariants,
}: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveShopProduct.bind(null, p?.id ?? null),
    {},
  );
  const [specs, setSpecs] = useState<Row[]>(() =>
    p?.specs.length ? p.specs.map(row) : [row()],
  );
  const edit = (key: number, k: keyof ShopSpec, v: string) =>
    setSpecs((all) => all.map((r) => (r.key === key ? { ...r, [k]: v } : r)));
  const [onSale, setOnSale] = useState(p?.salePriceCents != null);

  return (
    <form action={action} className="bo-form">
      <div className="bo-form-row">
        <label>
          Estado
          <Select
            defaultValue={p?.status ?? "draft"}
            name="status"
            options={[
              { value: "draft", label: "Rascunho (não aparece na loja)" },
              { value: "published", label: "Publicado" },
            ]}
          />
        </label>
        <label>
          Endereço{" "}
          <small className="bo-muted">(opcional; feito a partir do nome)</small>
          <input
            defaultValue={p?.slug}
            name="slug"
            placeholder="t-shirt-torvossauro"
          />
        </label>
      </div>

      <Pair label="Nome" name="name" values={p} />
      <Pair
        hint="(ex.: autor do livro, tamanho, material)"
        label="Subtítulo"
        name="subtitle"
        values={p}
      />
      <Pair
        hint="parágrafos separados por uma linha em branco"
        label="Descrição"
        name="desc"
        rows={7}
        values={p}
      />

      <h3 className="bo-h3">Preço</h3>
      <div className="bo-form-row">
        <label>
          Preço (€, com IVA)
          <input
            defaultValue={centsToInput(p?.priceCents)}
            inputMode="decimal"
            name="price"
            placeholder="0,00"
            required
          />
        </label>
        <label>
          IVA
          <Select
            defaultValue={String(p?.vatRate ?? 23)}
            name="vatRate"
            options={VAT_RATES.map((r) => ({
              value: String(r),
              label: `${r} %`,
            }))}
          />
        </label>
        <label className="bo-check">
          <input
            checked={onSale}
            onChange={(e) => setOnSale(e.target.checked)}
            type="checkbox"
          />{" "}
          Em promoção
        </label>
      </div>
      {onSale && (
        <div className="bo-form-row">
          <label>
            Preço de promoção (€)
            <input
              defaultValue={centsToInput(p?.salePriceCents)}
              inputMode="decimal"
              name="salePrice"
              placeholder="0,00"
              required
            />
          </label>
          <label>
            De <small className="bo-muted">(vazio = já)</small>
            <input
              defaultValue={p?.saleFrom ?? ""}
              name="saleFrom"
              type="date"
            />
          </label>
          <label>
            Até <small className="bo-muted">(vazio = sem fim)</small>
            <input
              defaultValue={p?.saleUntil ?? ""}
              name="saleUntil"
              type="date"
            />
          </label>
        </div>
      )}

      <h3 className="bo-h3">Referências e envio</h3>
      <div className="bo-form-row">
        <label>
          Referência interna
          <input defaultValue={p?.sku ?? ""} name="sku" />
        </label>
        <label>
          EAN / ISBN
          <input defaultValue={p?.ean ?? ""} inputMode="numeric" name="ean" />
        </label>
        <label>
          Peso (g) <small className="bo-muted">para os portes</small>
          <input
            defaultValue={p?.weightGrams ?? ""}
            min={0}
            name="weight"
            type="number"
          />
        </label>
        {!p && !hasVariants && (
          <label>
            Stock inicial
            <input defaultValue={0} min={0} name="stock" type="number" />
          </label>
        )}
        <label>
          Selo “Novo” até
          <input defaultValue={p?.newUntil ?? ""} name="newUntil" type="date" />
        </label>
      </div>
      <div className="bo-form-row">
        <label className="bo-check">
          <input
            defaultChecked={p?.pickupOnly}
            name="pickupOnly"
            type="checkbox"
          />{" "}
          Só levantamento no Museu (não se envia)
        </label>
        <label className="bo-check">
          <input defaultChecked={p?.alcohol} name="alcohol" type="checkbox" />{" "}
          Bebida alcoólica (pede confirmação de 18 anos)
        </label>
      </div>

      <h3 className="bo-h3">Categorias</h3>
      <div className="bo-shop-cats">
        {tree.map((c) => (
          <fieldset key={c.id}>
            <legend>
              <label className="bo-check">
                <input
                  defaultChecked={catIds.includes(c.id)}
                  name="cat"
                  type="checkbox"
                  value={c.id}
                />{" "}
                {c.namePt}
              </label>
            </legend>
            {c.children.map((s) => (
              <label className="bo-check" key={s.id}>
                <input
                  defaultChecked={catIds.includes(s.id)}
                  name="cat"
                  type="checkbox"
                  value={s.id}
                />{" "}
                {s.namePt}
              </label>
            ))}
          </fieldset>
        ))}
      </div>

      <h3 className="bo-h3">Coleções</h3>
      <div className="bo-form-row">
        {collections.map((c) => (
          <label className="bo-check" key={c.id}>
            <input
              defaultChecked={collIds.includes(c.id)}
              name="coll"
              type="checkbox"
              value={c.id}
            />{" "}
            {c.namePt}
          </label>
        ))}
        {!collections.length && (
          <span className="bo-muted">Ainda não há coleções.</span>
        )}
      </div>

      <h3 className="bo-h3">
        Características{" "}
        <small className="bo-muted">
          (ex.: Páginas · 240; Material · Algodão)
        </small>
      </h3>
      <div className="bo-specs">
        <div className="bo-specs-head" aria-hidden="true">
          <span>Nome (PT)</span>
          <span>Valor (PT)</span>
          <span>Nome (EN)</span>
          <span>Valor (EN)</span>
          <span />
        </div>
        {specs.map((s) => (
          <div className="bo-specs-row" key={s.key}>
            {(
              [
                ["kPt", "Nome (PT)"],
                ["vPt", "Valor (PT)"],
                ["kEn", "Nome (EN)"],
                ["vEn", "Valor (EN)"],
              ] as const
            ).map(([k, label]) => (
              <input
                aria-label={label}
                key={k}
                name={`spec${k[0].toUpperCase()}${k.slice(1)}`}
                onChange={(e) => edit(s.key, k, e.target.value)}
                value={s[k] ?? ""}
              />
            ))}
            <button
              aria-label="Remover linha"
              className="bo-btn-sm bad"
              onClick={() => setSpecs(specs.filter((r) => r.key !== s.key))}
              type="button"
            >
              ✕
            </button>
          </div>
        ))}
        <div>
          <button
            className="bo-btn-sm"
            onClick={() => setSpecs([...specs, row()])}
            type="button"
          >
            + Linha
          </button>
        </div>
      </div>

      <Msg state={state} />
      <div>
        <button className="btn btn-az" disabled={pending} type="submit">
          {pending ? "A guardar…" : p ? "Guardar" : "Criar produto"}
        </button>
      </div>
    </form>
  );
}
