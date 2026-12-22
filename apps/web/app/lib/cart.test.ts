import { expect, test } from "vitest";
import { addItem, describe, setQuantity, toParcels, totals, type CartItem } from "./cart";
import { searchProducts } from "./catalog";

const kurta: CartItem = { slug: "indigo-ajrak-kurta", colour: "ajrakIndigo", option: "M", qty: 1 }; // 3 in stock
const khussa: CartItem = { slug: "tan-leather-khussa", colour: "plainTan", option: "42", qty: 2 };

test("groups items into one parcel per seller", () => {
  const shawl: CartItem = { slug: "madder-ajrak-shawl", colour: "ajrakMadder", option: "Standard", qty: 1 };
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
  expect(addItem([], { ...kurta, option: "XL" })).toEqual([]);
  expect(setQuantity([kurta], kurta, 0)).toEqual([]);
});

test("search understands Roman Urdu and needs every word", () => {
  expect(searchProducts("joota").map((p) => p.department)).toEqual(["Fashion"]);
  expect(searchProducts("red kurta")).toEqual([]);
});

test("describes only the choices a buyer really made", () => {
  expect(describe({ slug: "used-android-phone", colour: "blue", option: "256 GB", qty: 1 })).toBe("Blue, storage 256 GB");
  expect(describe({ slug: "over-ear-headphones", colour: "black", option: "Standard", qty: 1 })).toBe("Black");
});

test("used goods can be found as second hand", () => {
  expect(searchProducts("second hand mobile").map((p) => p.slug)).toEqual(["used-android-phone"]);
});
