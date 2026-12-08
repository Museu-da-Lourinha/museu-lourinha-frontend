"use client";

import { useActionState, useRef } from "react";
import type { FormState } from "@/lib/backoffice/catalog-actions";
import { addShopImages } from "@/lib/backoffice/shop-actions";
import { Msg } from "./Msg";

/** Carregar várias fotografias de uma vez (reduzidas e comprimidas no servidor). */
export function ShopImageUpload({ productId }: { productId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, f) => {
      const r = await addShopImages(productId, prev, f);
      if (r.ok) form.current?.reset();
      return r;
    },
    {},
  );
  return (
    <form action={action} className="bo-filters" ref={form}>
      <label style={{ flex: "1 1 280px" }}>
        Adicionar fotografias{" "}
        <small className="bo-muted">
          JPG, PNG ou WebP · várias de uma vez · a primeira é a capa
        </small>
        <input
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          name="files"
          required
          type="file"
        />
      </label>
      <button className="btn btn-az" disabled={pending} type="submit">
        {pending ? "A carregar…" : "Carregar"}
      </button>
      <Msg inline state={state} />
    </form>
  );
}
