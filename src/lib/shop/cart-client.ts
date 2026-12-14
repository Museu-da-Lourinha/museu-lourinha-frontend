"use client";

import { useSyncExternalStore } from "react";
import { MAX_LINES, MAX_QTY_PER_LINE, lineKey, type CartItem } from "./checkout";

/**
 * Carrinho da loja, guardado no browser (localStorage). Só guarda escolhas
 * (produto, variante, quantidade); preços e stock vêm sempre do servidor.
 */

const KEY = "museu-loja-carrinho";
const EVENT = "museu-loja-carrinho";
const EMPTY: CartItem[] = [];

let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: EMPTY };

function read(): CartItem[] {
  if (typeof window === "undefined") return EMPTY;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.items;
  let items: CartItem[] = EMPTY;
  try {
    const v = raw ? JSON.parse(raw) : [];
    if (Array.isArray(v))
      items = v
        .filter((i) => i && typeof i.productId === "string" && Number.isInteger(i.qty) && i.qty > 0)
        .map((i) => ({ productId: i.productId, variantId: typeof i.variantId === "string" ? i.variantId : null, qty: Math.min(MAX_QTY_PER_LINE, i.qty) }))
        .slice(0, MAX_LINES);
  } catch {
    /* carrinho estragado: começa vazio */
  }
  cache = { raw, items };
  return items;
}

function write(items: CartItem[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* sem armazenamento (modo privado): o carrinho dura só esta página */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cartCount = (items: CartItem[]) => items.reduce((s, i) => s + i.qty, 0);

export function addToCart(item: CartItem) {
  const items = [...read()];
  const k = lineKey(item);
  const i = items.findIndex((x) => lineKey(x) === k);
  if (i >= 0) items[i] = { ...items[i], qty: Math.min(MAX_QTY_PER_LINE, items[i].qty + item.qty) };
  else if (items.length < MAX_LINES) items.push(item);
  write(items);
}

export function setCartQty(key: string, qty: number) {
  write(
    read()
      .map((x) => (lineKey(x) === key ? { ...x, qty: Math.max(0, Math.min(MAX_QTY_PER_LINE, qty)) } : x))
      .filter((x) => x.qty > 0),
  );
}

export function clearCart() {
  write([]);
}
