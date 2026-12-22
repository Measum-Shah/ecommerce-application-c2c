import { useSyncExternalStore } from "react";
import type { Product } from "./catalog";
import { addItem, refresh, setQuantity, type CartItem } from "./cart";

/** Small browser-saved list. The server always renders it empty. */
function savedList<T>(key: string, isValid: (value: T) => boolean) {
  const empty: T[] = [];
  let value: T[] | null = null;
  const listeners = new Set<() => void>();

  const load = (): T[] => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter(isValid) : empty;
    } catch {
      return empty;
    }
  };
  const get = () => (value ??= load());
  const set = (next: T[]) => {
    value = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Private browsing can block saving. The list still works for this visit.
    }
    listeners.forEach((run) => run());
  };
  const subscribe = (run: () => void) => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      value = null;
      run();
    };
    listeners.add(run);
    addEventListener("storage", onStorage);
    return () => {
      listeners.delete(run);
      removeEventListener("storage", onStorage);
    };
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => empty) };
}

const cart = savedList<CartItem>("allkind-cart-2", (i) => !!i && typeof i.optionId === "string" && typeof i.seller?.id === "string" && i.qty > 0);

export const useCart = cart.use;
export const addToCart = (item: CartItem) => cart.set(addItem(cart.get(), item));
export const changeQuantity = (item: CartItem, qty: number) => cart.set(setQuantity(cart.get(), item, qty));
export const emptyCart = () => cart.set([]);

/** Asks the server for today's prices and stock. Returns what changed. */
export async function refreshCart() {
  const items = cart.get();
  if (!items.length) return [];
  const response = await fetch("/cart/lines", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: items.map(({ productId, optionId }) => ({ productId, optionId })) }) }).catch(() => null);
  if (!response?.ok) return [];
  const { products } = (await response.json()) as { products: Product[] };
  const { items: next, news } = refresh(items, products);
  cart.set(next);
  return news;
}
