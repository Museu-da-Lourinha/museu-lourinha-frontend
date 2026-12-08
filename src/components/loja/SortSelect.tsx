"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

/** Ordenação da lista de produtos (?ordem=…). */
export function SortSelect() {
  const t = useTranslations("Loja.list");
  const router = useRouter();
  const params = useSearchParams();
  const value = params.get("ordem") ?? "novidades";
  return (
    <label className="shop-sort">
      <span>{t("sort")}</span>
      <select
        onChange={(e) => {
          const q = new URLSearchParams(params);
          q.set("ordem", e.target.value);
          router.replace(`?${q}`, { scroll: false });
        }}
        value={value}
      >
        <option value="novidades">{t("sortNew")}</option>
        <option value="nome">{t("sortName")}</option>
        <option value="preco-asc">{t("sortPriceUp")}</option>
        <option value="preco-desc">{t("sortPriceDown")}</option>
      </select>
    </label>
  );
}
