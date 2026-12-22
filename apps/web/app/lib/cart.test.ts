import { expect, test } from "vitest";
import { addItem, refresh, setQuantity, toItem, toParcels, totals } from "./cart";
import type { Product } from "./catalog";

const make = (id: string, seller: string, delivery: number, price: number, stock: number, optionName: string | null = null): Product => ({
  id, slug: id, name: id, department: "Wear", condition: "New", wear: null, summary: "", facts: [], photos: [], model: null, price, was: null, optionName, options: [{ id: `${id}-1`, label: "42", stock }], seller: { id: seller, name: seller, city: "Lahore", delivery }, rating: null, ratings: 0,
});
const boots = make("boots", "north", 25000, 740000, 3, "Size");
const drill = make("drill", "torque", 25000, 1650000, 14);
const lens = make("lens", "north", 25000, 100000, 1);

test("groups items into one parcel per seller, and adds delivery once for each", () => {
  const parcels = toParcels([toItem(boots, "boots-1"), toItem(drill, "drill-1", 2), toItem(lens, "lens-1")]);
  expect(parcels.map((p) => [p.seller.id, p.lines.length])).toEqual([["north", 2], ["torque", 1]]);
  expect(totals(parcels)).toEqual({ goods: 4140000, delivery: 50000, total: 4190000 });
});

test("never goes above the stock left, and zero removes an item", () => {
  const item = toItem(boots, "boots-1");
  expect(addItem([item], { ...item, qty: 9 })[0]?.qty).toBe(3);
  expect(setQuantity([item], item, 0)).toEqual([]);
});

test("describes only the choices a buyer really made", () => {
  expect(toItem(boots, "boots-1").option).toBe("Size 42");
  expect(toItem(drill, "drill-1").option).toBeNull();
});

test("a saved cart catches up with the shop and says what changed", () => {
  const cart = [toItem(boots, "boots-1", 3), toItem(drill, "drill-1"), toItem(lens, "lens-1")];
  const { items, news } = refresh(cart, [{ ...boots, options: [{ id: "boots-1", label: "42", stock: 2 }] }, { ...drill, price: 1500000 }]);
  expect(items.map((i) => [i.slug, i.qty, i.price])).toEqual([["boots", 2, 740000], ["drill", 1, 1500000]]);
  expect(news).toEqual(["Only 2 of boots left, so we changed the number.", "The price of drill has changed.", "lens is no longer for sale, so it's gone from your cart."]);
});
