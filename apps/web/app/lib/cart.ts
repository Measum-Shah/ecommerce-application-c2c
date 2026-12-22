import type { Department, Photo, Product, Seller } from "./catalog";

/** What the browser remembers about each thing. Prices and stock are refreshed from the server. */
export type CartItem = {
  productId: string; optionId: string; qty: number;
  slug: string; name: string; option: string | null; department: Department; photo: Photo | null; price: number; stock: number; seller: Seller;
};
export type Parcel = { seller: Seller; lines: CartItem[]; subtotal: number };

export const sameItem = (a: { optionId: string }, b: { optionId: string }) => a.optionId === b.optionId;

export function toItem(product: Product, optionId: string, qty = 1): CartItem {
  const option = product.options.find((o) => o.id === optionId)!;
  return {
    productId: product.id, optionId, qty, slug: product.slug, name: product.name, option: product.optionName ? `${product.optionName} ${option.label}` : null,
    department: product.department, photo: product.photos[0] ?? null, price: product.price, stock: option.stock, seller: product.seller,
  };
}

/** Sets a quantity, never above the stock left. Zero removes the item. */
export function setQuantity(items: CartItem[], item: CartItem, qty: number): CartItem[] {
  const allowed = Math.max(0, Math.min(qty, item.stock));
  if (allowed === 0) return items.filter((i) => !sameItem(i, item));
  if (items.some((i) => sameItem(i, item))) return items.map((i) => (sameItem(i, item) ? { ...item, qty: allowed } : i));
  return [...items, { ...item, qty: allowed }];
}

export const addItem = (items: CartItem[], item: CartItem) => setQuantity(items, item, (items.find((i) => sameItem(i, item))?.qty ?? 0) + item.qty);

/** Brings a saved cart up to date, and says in words what changed. */
export function refresh(items: CartItem[], products: Product[]) {
  const news: string[] = [];
  const next = items.flatMap((item) => {
    const product = products.find((p) => p.id === item.productId);
    const option = product?.options.find((o) => o.id === item.optionId);
    if (!product || !option || option.stock === 0) {
      news.push(`${item.name} ${product && option ? "just sold out" : "is no longer for sale"}, so it's gone from your cart.`);
      return [];
    }
    const fresh = toItem(product, item.optionId, Math.min(item.qty, option.stock));
    if (fresh.qty < item.qty) news.push(`Only ${option.stock} of ${product.name} left, so we changed the number.`);
    if (fresh.price !== item.price) news.push(`The price of ${product.name} has changed.`);
    return [fresh];
  });
  return { items: next, news };
}

/** One parcel per seller, because each seller ships their own items. */
export function toParcels(items: CartItem[]): Parcel[] {
  const groups = new Map<string, CartItem[]>();
  for (const i of items) groups.set(i.seller.id, [...(groups.get(i.seller.id) ?? []), i]);
  return [...groups.values()].map((lines) => ({ seller: lines[0]!.seller, lines, subtotal: lines.reduce((n, l) => n + l.price * l.qty, 0) }));
}

export function totals(parcels: Parcel[]) {
  const goods = parcels.reduce((sum, p) => sum + p.subtotal, 0);
  const delivery = parcels.reduce((sum, p) => sum + p.seller.delivery, 0);
  return { goods, delivery, total: goods + delivery };
}
