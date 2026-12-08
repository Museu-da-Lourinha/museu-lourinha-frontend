import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  sortProducts,
  todayLisbon,
  tx,
  type Store,
  type StoreCategory,
  type StoreProduct,
} from "@/lib/shop/store";
import { ProductCard } from "./ProductCard";
import { SortSelect } from "./SortSelect";

type Props = {
  store: Store;
  products: StoreProduct[];
  /** Filtro por subcategoria (só nas categorias). */
  subs?: StoreCategory[];
  activeSub?: string;
  basePath: string;
  ordem?: string;
  /** Mantém a ordem recebida em "novidades" (coleções: a ordem do backoffice). */
  keepOrder?: boolean;
};

/** Lista de produtos: filtros (subcategorias), contagem, ordenação e grelha. */
export async function ProductList({
  store,
  products,
  subs,
  activeSub,
  basePath,
  ordem,
  keepOrder,
}: Props) {
  const t = await getTranslations("Loja.list");
  const empty = await getTranslations("Loja");
  const locale = await getLocale();
  const list = sortProducts(products, ordem, locale, todayLisbon(), keepOrder);

  return (
    <>
      <div className="shop-tools reveal">
        {subs && subs.length > 0 && (
          <div aria-label={t("filters")} className="chips" role="group">
            <Link
              aria-current={!activeSub ? "true" : undefined}
              className={!activeSub ? "on" : undefined}
              href={basePath}
              scroll={false}
            >
              {t("all")}
            </Link>
            {subs.map((s) => (
              <Link
                key={s.slug}
                aria-current={activeSub === s.slug ? "true" : undefined}
                className={activeSub === s.slug ? "on" : undefined}
                href={`${basePath}?sub=${s.slug}`}
                scroll={false}
              >
                {tx(s.name, locale)}
              </Link>
            ))}
          </div>
        )}
        <div className="shop-tools-r">
          <span className="shop-count">{t("count", { n: list.length })}</span>
          {list.length > 1 && (
            <Suspense>
              <SortSelect />
            </Suspense>
          )}
        </div>
      </div>
      {list.length ? (
        <div className="pgrid stagger">
          {list.map((p) => (
            <ProductCard key={p.id} p={p} store={store} />
          ))}
        </div>
      ) : (
        <p className="shop-empty reveal">{empty("empty")}</p>
      )}
    </>
  );
}
