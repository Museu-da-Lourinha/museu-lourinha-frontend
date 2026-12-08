/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

/** Galeria com miniaturas (página de produto). */
export function ProductGallery({
  images,
  label,
  alt,
}: {
  images: { src: string; photo?: boolean }[];
  label: string;
  alt: string;
}) {
  const [i, setI] = useState(0);
  const cur = images[i]!;
  return (
    <div className="pdp-gallery">
      {images.length > 1 && (
        <div aria-label={label} className="pdp-thumbs" role="group">
          {images.map((im, k) => (
            <button
              key={im.src + k}
              aria-label={`${k + 1} / ${images.length}`}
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
      )}
      <div className="pdp-main">
        <img
          alt={alt}
          className={cur.photo ? "photo" : undefined}
          src={cur.src}
        />
      </div>
    </div>
  );
}

export type BuyOption = { id: string; label: string; stock: number };

/** Opção (variante), quantidade e botão de compra. O carrinho chega na Fase 3. */
export function ProductBuy({
  options,
  stock,
}: {
  options: BuyOption[];
  stock: number;
}) {
  const t = useTranslations("Loja.product");
  const firstAvailable = options.find((o) => o.stock > 0) ?? options[0];
  const [opt, setOpt] = useState<string | null>(firstAvailable?.id ?? null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState(false);
  const max = options.length
    ? (options.find((o) => o.id === opt)?.stock ?? 0)
    : stock;
  const out = max <= 0;
  return (
    <div className="pdp-buy">
      {options.length > 0 && (
        <fieldset className="pdp-sizes">
          <legend>{t("option")}</legend>
          {options.map((o) => (
            <button
              key={o.id}
              aria-pressed={o.id === opt}
              className={
                [o.id === opt ? "on" : "", o.stock <= 0 ? "none" : ""]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              onClick={() => {
                setOpt(o.id);
                setQty(1);
              }}
              title={o.stock <= 0 ? t("soldOut") : undefined}
              type="button"
            >
              {o.label}
            </button>
          ))}
        </fieldset>
      )}
      <div className="pdp-row">
        <div aria-label={t("qty")} className="qty" role="group">
          <button
            aria-label="−"
            disabled={out || qty <= 1}
            onClick={() => setQty((q) => q - 1)}
            type="button"
          >
            −
          </button>
          <output aria-live="polite">{qty}</output>
          <button
            aria-label="+"
            disabled={out || qty >= max}
            onClick={() => setQty((q) => q + 1)}
            type="button"
          >
            +
          </button>
        </div>
        <button
          className="btn btn-az pdp-add"
          disabled={out}
          onClick={() => setMsg(true)}
          type="button"
        >
          {out ? t("soldOut") : t("add")}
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
