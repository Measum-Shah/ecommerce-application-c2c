import { expect, test } from "vitest";
import { addItem, describe, setQuantity, toParcels, totals, type CartItem } from "./cart";
import { searchProducts } from "./catalog";

const boots: CartItem = { slug: "boots", option: "42", qty: 1 }; // 3 in stock, North Lane
const drill: CartItem = { slug: "drill", option: "Standard", qty: 2 }; // Torque

test("groups items into one parcel per seller", () => {
  const parcels = toParcels([boots, drill, { slug: "spectacles", option: "Standard", qty: 1 }]);
  expect(parcels.map((p) => [p.seller.id, p.lines.length])).toEqual([["northlane", 2], ["torque", 1]]);
});

test("adds delivery once per parcel", () => {
  expect(totals(toParcels([boots, drill]))).toEqual({ goods: 4040000, delivery: 50000, total: 4090000 });
});

test("never goes above the stock left", () => {
  expect(addItem([boots], { ...boots, qty: 9 })[0]?.qty).toBe(3);
});

test("a sold-out size can't be added, and zero removes an item", () => {
  expect(addItem([], { ...boots, option: "46" })).toEqual([]);
  expect(setQuantity([boots], boots, 0)).toEqual([]);
});

test("describes only the choices a buyer really made", () => {
  expect(describe(boots)).toBe("Size 42");
  expect(describe(drill)).toBe("");
});

test("search understands Roman Urdu and needs every word", () => {
  expect(searchProducts("joota").map((p) => p.slug)).toEqual(["boots"]);
  expect(searchProducts("purana camera").map((p) => p.slug)).toEqual(["camera"]);
  expect(searchProducts("red camera")).toEqual([]);
});
