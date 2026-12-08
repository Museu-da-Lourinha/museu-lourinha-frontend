/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

/** Galeria com miniaturas (página de produto). */
export function ProductGallery({
  images,
  label,
}: {
  images: { src: string; photo?: boolean }[];
  label: string;
}) {
  const [i, setI] = useState(0);
  const cur = images[i]!;
  return (
    <div className="pdp-gallery">
      <div aria-label={label} className="pdp-thumbs" role="group">
        {images.map((im, k) => (
          <button
            key={im.src + k}
            aria-pressed={k === i}
            className={k === i ? "on" : undefined}
            onClick={() => setI(k)}
            type="button"
          >
            <img
              alt=""
              className={im.photo ? "photo" : undefined}
              src={im.src}
            />
          </button>
        ))}
      </div>
      <div className="pdp-main">
        <img alt="" className={cur.photo ? "photo" : undefined} src={cur.src} />
      </div>
    </div>
  );
}

/** Tamanho, quantidade e botão de compra. Na maquete não junta ao carrinho. */
export function ProductBuy({
  sizes,
  soldOut,
}: {
  sizes?: string[];
  soldOut?: boolean;
}) {
  const t = useTranslations("Loja.product");
  const [size, setSize] = useState<string | null>(sizes?.[2] ?? null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(false);
  return (
    <div className="pdp-buy">
      {sizes && (
        <fieldset className="pdp-sizes">
          <legend>{t("size")}</legend>
          {sizes.map((s) => (
            <button
              key={s}
              aria-pressed={s === size}
              className={s === size ? "on" : undefined}
              onClick={() => setSize(s)}
              type="button"
            >
              {s}
            </button>
          ))}
        </fieldset>
      )}
      <div className="pdp-row">
        <div aria-label={t("qty")} className="qty" role="group">
          <button
            aria-label="−"
            disabled={soldOut || qty <= 1}
            onClick={() => setQty((q) => q - 1)}
            type="button"
          >
            −
          </button>
          <output aria-live="polite">{qty}</output>
          <button
            aria-label="+"
            disabled={soldOut}
            onClick={() => setQty((q) => q + 1)}
            type="button"
          >
            +
          </button>
        </div>
        <button
          className="btn btn-az pdp-add"
          disabled={soldOut}
          onClick={() => setMsg(true)}
          type="button"
        >
          {soldOut ? t("soldOut") : t("add")}
        </button>
      </div>
      {msg && (
        <p className="pdp-msg" role="status">
          {t("soon")}
        </p>
      )}
    </div>
  );
}
