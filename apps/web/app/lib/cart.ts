import { getProduct, getSeller, type Product, type Seller } from "./catalog";
import { finishes, type FinishId } from "./finishes";

export type CartItem = { slug: string; colour: FinishId; option: string; qty: number };
export type CartLine = CartItem & { product: Product; stock: number };
export type Parcel = { seller: Seller; lines: CartLine[]; subtotal: number };

export const sameItem = (a: CartItem, b: CartItem) => a.slug === b.slug && a.colour === b.colour && a.option === b.option;

export const stockOf = (slug: string, option: string) => getProduct(slug)?.options.find((o) => o.label === option)?.stock ?? 0;

/** Units already in the cart for one option, across colours, because they share stock. */
const taken = (items: CartItem[], item: CartItem) =>
  items.filter((i) => i.slug === item.slug && i.option === item.option && !sameItem(i, item)).reduce((n, i) => n + i.qty, 0);

/** Sets a quantity, never above the stock left. Zero removes the item. */
export function setQuantity(items: CartItem[], item: CartItem, qty: number): CartItem[] {
  const allowed = Math.max(0, Math.min(qty, stockOf(item.slug, item.option) - taken(items, item)));
  if (allowed === 0) return items.filter((i) => !sameItem(i, item));
  if (items.some((i) => sameItem(i, item))) return items.map((i) => (sameItem(i, item) ? { ...i, qty: allowed } : i));
  return [...items, { ...item, qty: allowed }];
}

export function addItem(items: CartItem[], item: CartItem) {
  const current = items.find((i) => sameItem(i, item))?.qty ?? 0;
  return setQuantity(items, item, current + item.qty);
}

/** One parcel per seller, because each seller ships their own items. */
export function toParcels(items: CartItem[]): Parcel[] {
  const parcels = new Map<string, Parcel>();
  for (const item of items) {
    const product = getProduct(item.slug);
    if (!product) continue;
    const parcel = parcels.get(product.sellerId) ?? { seller: getSeller(product.sellerId), lines: [], subtotal: 0 };
    parcel.lines.push({ ...item, product, stock: stockOf(item.slug, item.option) });
    parcel.subtotal += product.price * item.qty;
    parcels.set(product.sellerId, parcel);
  }
  return [...parcels.values()];
}

export function totals(parcels: Parcel[]) {
  const goods = parcels.reduce((sum, p) => sum + p.subtotal, 0);
  const delivery = parcels.reduce((sum, p) => sum + p.seller.delivery, 0);
  return { goods, delivery, total: goods + delivery };
}

/** "Blue, storage 128 GB". Only names the things the buyer had a choice in. */
export function describe(item: CartItem) {
  const product = getProduct(item.slug);
  const parts = [
    (product?.colours.length ?? 0) > 1 && finishes[item.colour].name,
    product?.optionName && `${product.optionName.toLowerCase()} ${item.option}`,
  ].filter(Boolean);
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
