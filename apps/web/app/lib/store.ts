import { useMemo, useSyncExternalStore } from "react";
import { addItem, setQuantity, type CartItem } from "./cart";
import { getProduct } from "./catalog";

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

const cart = savedList<CartItem>(
  "allkind-cart",
  (i) => !!i && typeof i.qty === "number" && i.qty > 0 && !!getProduct(i.slug)?.options.some((o) => o.label === i.option),
);
const viewed = savedList<string>("allkind-viewed", (slug) => !!getProduct(slug));

export const useCart = cart.use;
export const addToCart = (item: CartItem) => cart.set(addItem(cart.get(), item));
export const changeQuantity = (item: CartItem, qty: number) => cart.set(setQuantity(cart.get(), item, qty));

export const rememberViewed = (slug: string) => viewed.set([slug, ...viewed.get().filter((s) => s !== slug)].slice(0, 8));
export const clearViewed = () => viewed.set([]);
export function useViewed() {
  const slugs = viewed.use();
  return useMemo(() => slugs.flatMap((slug) => getProduct(slug) ?? []), [slugs]);
}
