import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { tx, type ShopProduct, type Tx } from "@/data/loja-maquete";
import { ProductCard } from "./ProductCard";
import { SortSelect } from "./SortSelect";

type Props = {
  products: ShopProduct[];
  /** Filtro por subcategoria (só nas categorias). */
  subs?: { slug: string; name: Tx }[];
  activeSub?: string;
  basePath: string;
  ordem?: string;
};

/** Lista de produtos: filtros (subcategorias), contagem, ordenação e grelha. */
export async function ProductList({
  products,
  subs,
  activeSub,
  basePath,
  ordem,
}: Props) {
  const t = await getTranslations("Loja.list");
  const locale = await getLocale();
  const list = [...products];
  if (ordem === "nome")
    list.sort((a, b) =>
      tx(a.name, locale).localeCompare(tx(b.name, locale), locale),
    );
  else if (!ordem || ordem === "novidades")
    list.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
  // Ordenar por preço: na maquete não há preços (fica a ordem atual).

  return (
    <>
      <div className="shop-tools reveal">
        {subs && (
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
          <Suspense>
            <SortSelect />
          </Suspense>
        </div>
      </div>
      <div className="pgrid stagger">
        {list.map((p) => (
          <ProductCard key={p.slug} p={p} />
        ))}
      </div>
    </>
  );
}
