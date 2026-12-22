import { expect, test } from "vitest";
import { rupees } from "./money";
import { sales, statement } from "./seller-day";

test("a statement always adds back up to sales", () => {
  const s = statement(sales.reduce((n, d) => n + d.amount, 0), rupees(4850), 10);
  expect(s).toEqual({ gross: 12200000, refunds: 485000, commission: 1171500, payout: 10543500 });
  expect(s.payout + s.commission + s.refunds).toBe(s.gross);
});

test("commission is rounded to whole paisa", () => {
  expect(statement(3333, 0, 10)).toEqual({ gross: 3333, refunds: 0, commission: 333, payout: 3000 });
});
