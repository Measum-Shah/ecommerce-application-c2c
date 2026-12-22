import type { CartItem } from "./cart";
import type { Shot } from "./catalog";
import { rupees } from "./money";

/* Sample day for one shop. The orders and ledger API replaces this in phases 4 and 5. */

type Common = { id: string; due: string; late?: boolean };
export type Task = Common &
  (
    | { kind: "pack"; order: string; city: string; pay: string; items: CartItem[] }
    | { kind: "return"; order: string; slug: Shot; reason: string; refund: number }
    | { kind: "question"; slug: Shot; text: string }
    | { kind: "stock"; slug: Shot; left: number; soldPerWeek: number }
  );

/** Already in the order a seller should deal with them. */
export const tasks: Task[] = [
  { id: "t1", kind: "pack", order: "2041", city: "Peshawar", pay: "Collect Rs 24,100 in cash on delivery", due: "Courier at 2 pm", late: true, items: [{ slug: "desk-lamp", option: "Standard", qty: 1 }, { slug: "alarm-clock", option: "Standard", qty: 3 }] },
  { id: "t2", kind: "pack", order: "2043", city: "Lahore", pay: "Paid online", due: "Ship today", items: [{ slug: "lounge-chair", option: "Standard", qty: 1 }] },
  { id: "t3", kind: "stock", slug: "alarm-clock", left: 4, soldPerWeek: 9, due: "3 days left" },
  { id: "t4", kind: "question", slug: "brass-vase", text: "Would you sell two together for a better price?", due: "3 hours ago" },
  { id: "t5", kind: "return", order: "2018", slug: "desk-lamp", reason: "The clamp is too small for my desk", refund: rupees(11200), due: "By Thursday" },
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
