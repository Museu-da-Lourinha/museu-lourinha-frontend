"use client";

import { Link } from "@/i18n/navigation";
import { ROUTES } from "@/data/navigation";
import { cartCount, useCart } from "@/lib/shop/cart-client";

/** Carrinho na barra da loja, com o número de artigos. */
export function CartButton({ label }: { label: string }) {
  const n = cartCount(useCart());
  return (
    <Link aria-label={`${label} (${n})`} className="shopbar-cart" href={`${ROUTES.loja}/carrinho`}>
      <svg aria-hidden="true" fill="none" height="20" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="20">
        <path d="M5 8h14l-1.2 12H6.2z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </svg>
      <b>{n}</b>
    </Link>
  );
}
