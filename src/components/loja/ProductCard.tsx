/* eslint-disable @next/next/no-img-element */
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import {
  eurFmt,
  isNew,
  mainCategoryOf,
  onSale,
  priceOf,
  soldOut,
  todayLisbon,
  tx,
  txOrNull,
  type Store,
  type StoreProduct,
} from "@/lib/shop/store";

/** Cartão de produto: foto, selos (Novo / Promoção / Esgotado), categoria, nome, subtítulo e preço. */
export async function ProductCard({
  p,
  store,
}: {
  p: StoreProduct;
  store: Store;
}) {
  const t = await getTranslations("Loja.badge");
  const locale = await getLocale();
  const today = todayLisbon();
  const where = mainCategoryOf(store, p);
  const price = priceOf(p, today);
  const out = soldOut(p);
  const img = p.images[0] ?? where?.main.icon ?? null;
  const subtitle = txOrNull(p.subtitle, locale);
  return (
    <Link
      className={`pcard ${where?.main.area ?? "a-pal"}${out ? " out" : ""}`}
      href={`${ROUTES.loja}/produto/${p.slug}`}
    >
      <div className={`ph${p.images[0] ? " photo" : ""}`}>
        {img && <img alt="" loading="lazy" src={img} />}
        <span className="badges">
          {isNew(p, today) && <span className="badge">{t("new")}</span>}
          {onSale(p, today) && <span className="badge sale">{t("sale")}</span>}
          {out && <span className="badge out">{t("soldOut")}</span>}
        </span>
      </div>
      <span className="pc-cat">{where ? tx(where.main.name, locale) : ""}</span>
      <h3>{tx(p.name, locale)}</h3>
      {subtitle && <span className="pc-sub">{subtitle}</span>}
      <span className="pc-price">
        {price.was != null && <s>{eurFmt(price.was, locale)}</s>}
        {eurFmt(price.now, locale)}
      </span>
    </Link>
  );
}
