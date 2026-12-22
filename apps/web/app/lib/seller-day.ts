import type { FinishId } from "./finishes";
import { rupees } from "./money";

/* Sample day for one shop. The orders and ledger API replaces this in phases 4 and 5. */

type Common = { id: string; due: string; late?: boolean };
export type Task = Common &
  (
    | { kind: "pack"; order: string; city: string; pay: "Cash on delivery" | "Paid online"; items: { slug: string; colour: FinishId; size: string; qty: number }[] }
    | { kind: "return"; order: string; slug: string; colour: FinishId; reason: string; refund: number }
    | { kind: "question"; slug: string; colour: FinishId; text: string }
    | { kind: "stock"; slug: string; colour: FinishId; size: string; left: number; soldPerWeek: number }
  );

/** Already in the order a seller should deal with them. */
export const tasks: Task[] = [
  { id: "t1", kind: "pack", order: "2041", city: "Peshawar", pay: "Cash on delivery", due: "Courier comes at 2 pm", late: true, items: [{ slug: "indigo-ajrak-kurta", colour: "ajrakIndigo", size: "L", qty: 2 }] },
  { id: "t2", kind: "pack", order: "2043", city: "Lahore", pay: "Paid online", due: "Ship today", items: [{ slug: "madder-ajrak-shawl", colour: "ajrakMadder", size: "One size", qty: 1 }, { slug: "indigo-ajrak-kurta", colour: "ajrakMadder", size: "S", qty: 1 }] },
  { id: "t3", kind: "stock", slug: "indigo-ajrak-kurta", colour: "ajrakIndigo", size: "M", left: 3, soldPerWeek: 5, due: "Runs out in about 4 days" },
  { id: "t4", kind: "question", slug: "madder-ajrak-shawl", colour: "ajrakMadder", text: "Is the wool part itchy? It is for my mother.", due: "Asked 3 hours ago" },
  { id: "t5", kind: "return", order: "2018", slug: "indigo-ajrak-kurta", colour: "ajrakIndigo", reason: "Too long in the sleeves", refund: rupees(4850), due: "Answer by Thursday" },
  { id: "t6", kind: "pack", order: "2044", city: "Vehari", pay: "Cash on delivery", due: "Ship tomorrow", items: [{ slug: "indigo-ajrak-kurta", colour: "ajrakMadder", size: "XS", qty: 1 }] },
];

const daily = [4200, 6500, 3200, 8900, 7400, 12600, 15100, 5300, 6100, 9800, 7200, 10400, 16900, 8400];

export const sales = daily.map((amount, i) => {
  const date = new Date(Date.UTC(2026, 11, 9 + i));
  const part = (o: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  return { label: `${part({ weekday: "long" })} ${part({ day: "numeric", month: "long" })}`, short: part({ day: "numeric", month: "short" }), amount: rupees(amount) };
});

/** Commission is charged on what the seller keeps, so refunded items carry none. */
export function statement(gross: number, refunds: number, commissionPercent: number) {
  const kept = gross - refunds;
  const commission = Math.round((kept * commissionPercent) / 100);
  return { gross, refunds, commission, payout: kept - commission };
}
