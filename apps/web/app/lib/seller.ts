import type { OrderItem } from "./orders";
import type { Department, Photo } from "./catalog";

/** What a seller sees of their own shop, as the API sends it. */
type Common = { id: string; due: string; late: boolean };
type Named = { title: string; small: string | null };
export type Task = Common & (
  | { kind: "pack" | "ship" | "inspect"; partId: string; order: string; city: string; pay: string; items: OrderItem[] }
  | ({ kind: "return" | "receive"; returnId: string; order: string; qty: number; reason: string; refund: number; payment: "cash" | "online" } & Named)
  | ({ kind: "question"; questionId: string; text: string } & Named)
  | ({ kind: "stock"; productId: string; variantId: string; option: string | null; left: number; perWeek: number; suggest?: number } & Named)
);
export type Money = {
  sold: number; delivery: number; refunded: number; commission: number; cost: number; orders: number; expenses: number; profit: number;
  products?: { id: string; title: string; units: number; sales: number; refunds: number; commission: number; cost: number; profit: number }[];
  entries?: { id: string; at: string; what: string; order: string | null; credit: number; debit: number; balance: number }[];
};
export type Balance = { balance: number; waiting: number; ready: number; owes: number };
export type Variant = { id: string; label: string; available: number; reserved: number; damaged: number; cost: number };
export type OwnProduct = {
  id: string; slug: string; title: string; department: Department; condition: "New" | "Used"; wear: string; summary: string; facts: { name: string; value: string }[]; tags: string[]; photos: Photo[];
  price: number; was: number | null; optionName: string; status: "draft" | "live" | "paused" | "review"; reason: string | null; sold: number; variants: Variant[]; updatedAt: string;
};
export const productWords = { draft: "Draft", live: "For sale", paused: "Paused", review: "Being checked" } as const;

/** Rupees typed by a person, as paisa. */
export const toPaisa = (typed: string) => Math.round(Number(typed.replace(/[^\d.]/g, "") || 0) * 100);
export const toRupees = (paisa: number | null | undefined) => (paisa ? String(paisa / 100) : "");
