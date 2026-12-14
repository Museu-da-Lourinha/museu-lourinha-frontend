import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { loadStore } from "@/lib/shop/store.server";
import { tx } from "@/lib/shop/store";
import { CartButton } from "./CartButton";

/**
 * Barra de categorias da loja (como a segunda barra da Rijksmuseum Shop).
 * Fica fixa por baixo da navegação, com pesquisa e carrinho à direita.
 */
export async function ShopBar({ active }: { active?: string }) {
  const t = await getTranslations("Loja.bar");
  const locale = await getLocale();
  const { categories } = await loadStore();
  return (
    <nav aria-label={t("label")} className="subnav shopbar">
      <div className="in">
        <Link
          aria-current={active === "home" ? "page" : undefined}
          className={active === "home" ? "on" : undefined}
          href={ROUTES.loja}
        >
          {t("home")}
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            aria-current={active === c.slug ? "page" : undefined}
            className={active === c.slug ? "on" : undefined}
            href={`${ROUTES.loja}/${c.slug}`}
          >
            {tx(c.name, locale)}
          </Link>
        ))}
      </div>
      <span className="shopbar-tools">
        <Link
          aria-label={t("search")}
          className="shopbar-btn"
          href="/pesquisa?tipo=product"
        >
          <svg
            aria-hidden="true"
            fill="none"
            height="20"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="20"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </Link>
        <CartButton label={t("cart")} />
      </span>
    </nav>
  );
}
