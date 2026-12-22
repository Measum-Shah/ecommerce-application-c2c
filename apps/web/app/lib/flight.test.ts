import { expect, test } from "vitest";
import { studio, type Product } from "./catalog";
import { makeFlight, project } from "./flight";

const thing = (slug: string, department: Product["department"]) => ({ slug, department, photos: [studio("camera")] }) as Product;
const flight = makeFlight([...Array.from({ length: 6 }, (_, i) => thing(`e${i}`, "Electronics")), thing("h", "Home"), thing("b", "Books")]);

test("only departments with something to show get a stop, with at most four things", () => {
  expect(flight.zones.map((z) => z.department)).toEqual(["Electronics", "Home", "Books"]);
  expect(flight.things.length).toBe(6);
  for (const t of flight.things) expect(t.z - 1).toBeLessThanOrEqual(flight.journey);
});

test("an empty shop still has a front page", () => {
  expect(makeFlight([]).backdropAt(0)).toMatch(/^rgb/);
});

test("things grow as the camera approaches and vanish once passed", () => {
  const at = { x: 0.5, y: 0, z: 3 };
  expect(project(at, 0).scale).toBeLessThan(project(at, 2).scale);
  expect(project(at, 2.95).opacity).toBe(0);
});
