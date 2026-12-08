/* eslint-disable @next/next/no-img-element */
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { categoryBySlug, tx, type ShopProduct } from "@/data/loja-maquete";

/** Preço da maquete: não há preços reais (ver docs/PLAN-loja-online.md). */
export const mockPrice = (locale: string) =>
  locale === "en" ? "€00.00" : "00,00 €";

/** Cartão de produto: foto, selos (Novo / Promoção / Esgotado), nome, subcategoria e preço. */
export async function ProductCard({ p }: { p: ShopProduct }) {
  const t = await getTranslations("Loja.badge");
  const locale = await getLocale();
  const cat = categoryBySlug(p.cat);
  const sub = cat?.subs.find((s) => s.slug === p.sub);
  return (
    <Link
      className={`pcard ${p.area}${p.soldOut ? " out" : ""}`}
      href={`${ROUTES.loja}/produto/${p.slug}`}
    >
      <div className="ph">
        <img alt="" src={p.icon} />
        <span className="badges">
          {p.isNew && <span className="badge">{t("new")}</span>}
          {p.onSale && <span className="badge sale">{t("sale")}</span>}
          {p.soldOut && <span className="badge out">{t("soldOut")}</span>}
        </span>
      </div>
      <span className="pc-cat">{cat ? tx(cat.name, locale) : ""}</span>
      <h3>{tx(p.name, locale)}</h3>
      {sub && tx(sub.name, locale) !== tx(p.name, locale) && (
        <span className="pc-sub">{tx(sub.name, locale)}</span>
      )}
      <span className="pc-price">
        {p.onSale && <s>{mockPrice(locale)}</s>}
        {mockPrice(locale)}
      </span>
    </Link>
  );
}
