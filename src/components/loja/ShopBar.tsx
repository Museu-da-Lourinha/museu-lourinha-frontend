import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { SHOP_CATEGORIES, tx } from "@/data/loja-maquete";

/**
 * Barra de categorias da loja (como a segunda barra da Rijksmuseum Shop).
 * Fica fixa por baixo da navegação, com pesquisa e carrinho à direita.
 */
export async function ShopBar({ active }: { active?: string }) {
  const t = await getTranslations("Loja.bar");
  const locale = await getLocale();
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
        {SHOP_CATEGORIES.map((c) => (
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
        <button aria-label={t("search")} type="button">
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
        </button>
        <button
          aria-label={`${t("cart")} (0)`}
          className="shopbar-cart"
          type="button"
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
            <path d="M5 8h14l-1.2 12H6.2z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          <b>0</b>
        </button>
      </span>
    </nav>
  );
}
