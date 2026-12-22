import { expect, test } from "vitest";
import { products } from "./catalog";
import { backdropAt, journey, project, things, zoneAt, zones } from "./flight";

test("every product floats somewhere on the journey", () => {
  expect(new Set(things.map((t) => t.product.slug)).size).toBe(products.length);
  for (const t of things) expect(t.z - 1).toBeLessThanOrEqual(journey);
});

test("things grow as the camera approaches and vanish once passed", () => {
  const at = { x: 0.5, y: 0, z: 3 };
  expect(project(at, 0).scale).toBeLessThan(project(at, 2).scale);
  expect(project(at, 2.95).opacity).toBe(0);
});

test("the backdrop is exactly the department colour on arrival", () => {
  expect(backdropAt(0)).toBe("rgb(255 106 43)");
  expect(backdropAt(zones[1]!.start - 0.75)).toBe("rgb(168 205 248)");
  expect(zoneAt(journey)).toBe(zones.length - 1);
});
