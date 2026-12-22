import { expect, test } from "vitest";
import { formatPrice, rupees } from "./money";

test("formats whole rupees without decimals", () => {
  expect(formatPrice(rupees(3250))).toBe("Rs 3,250");
});

test("keeps paisa when there are any", () => {
  expect(formatPrice(325005)).toBe("Rs 3,250.05");
  expect(formatPrice(-150)).toBe("-Rs 1.50");
});

test("converts decimals to whole paisa", () => {
  expect(rupees(19.99)).toBe(1999);
});
