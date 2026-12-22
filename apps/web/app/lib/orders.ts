/** Orders as the API shows them. */
export type PartStatus = "unpaid" | "placed" | "packed" | "shipped" | "delivered" | "refused" | "cancelled";
export type OrderItem = { id: string; productId: string; slug: string; title: string; option: string | null; photo: string | null; small: string | null; price: number; qty: number; returned: number };
export type Return = { id: string; itemId: string; qty: number; reason: string; refund: number; status: "asked" | "accepted" | "declined" | "disputed" | "refunded" | "closed"; answer: string | null; dispute: string | null; ruling: string | null };
export type Part = {
  id: string; number: string; status: PartStatus; goods: number; delivery: number; refunded: number; payment: "cash" | "online"; courier: string | null; tracking: string | null; toInspect: boolean;
  createdAt: string; deliveredAt: string | null; history: { status: PartStatus; at: string; note: string | null }[]; items: OrderItem[];
};
export type BuyerPart = Part & { shop: string; returns: Return[]; canReturn: boolean };
export type Address = { name: string; phone: string; city: string; street: string };
export type Order = { id: string; number: number; total: number; payment: "cash" | "online"; paid: boolean; payBy: string | null; address: Address; createdAt: string; parts: BuyerPart[]; reviewed: string[]; testPayments: boolean };

export const statusWords: Record<PartStatus, string> = { unpaid: "Not paid yet", placed: "Placed", packed: "Packed", shipped: "On its way", delivered: "Delivered", refused: "Refused", cancelled: "Cancelled" };
export const returnWords: Record<Return["status"], string> = {
  asked: "Waiting for the seller's answer", accepted: "Accepted. Send it back to the seller", declined: "The seller said no", disputed: "We're looking into it", refunded: "Refunded", closed: "Closed",
};

const zone = "Asia/Karachi";
export const onDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: zone });
export const atTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zone });
