import { expect, test } from "vitest";
import { addItem, setQuantity, toParcels, totals, type CartItem } from "./cart";
import { searchProducts } from "./catalog";

const kurta: CartItem = { slug: "indigo-ajrak-kurta", colour: "ajrakIndigo", size: "M", qty: 1 }; // 3 in stock
const khussa: CartItem = { slug: "tan-leather-khussa", colour: "plainTan", size: "42", qty: 2 };

test("groups items into one parcel per seller", () => {
  const shawl: CartItem = { slug: "madder-ajrak-shawl", colour: "ajrakMadder", size: "One size", qty: 1 };
  const parcels = toParcels([kurta, khussa, shawl]);
  expect(parcels.map((p) => [p.seller.id, p.lines.length])).toEqual([["soomro", 2], ["kasur", 1]]);
});

test("adds delivery once per parcel", () => {
  expect(totals(toParcels([kurta, khussa]))).toEqual({ goods: 1265000, delivery: 55000, total: 1320000 });
});

test("never goes above the stock left", () => {
  expect(addItem([kurta], { ...kurta, qty: 9 })[0]?.qty).toBe(3);
});

test("colours of the same size share stock", () => {
  const cart = addItem([{ ...kurta, qty: 2 }], { ...kurta, colour: "ajrakMadder", qty: 5 });
  expect(cart.map((i) => i.qty)).toEqual([2, 1]);
});

test("a sold-out size can't be added, and zero removes an item", () => {
  expect(addItem([], { ...kurta, size: "XL" })).toEqual([]);
  expect(setQuantity([kurta], kurta, 0)).toEqual([]);
});

test("search understands Roman Urdu and needs every word", () => {
  expect(searchProducts("joota").map((p) => p.category)).toEqual(["Footwear", "Footwear"]);
  expect(searchProducts("red kurta")).toEqual([]);
});
