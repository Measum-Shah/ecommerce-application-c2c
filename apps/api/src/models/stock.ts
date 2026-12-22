import { model, Schema } from "mongoose";
import { lockRecords } from "./audit.ts";

export const stockKinds = ["bought", "corrected", "damaged", "reserved", "released", "shipped", "returned", "returned damaged"] as const;
export type StockKind = (typeof stockKinds)[number];

/** Every change to every count. The current numbers must always equal the sum of these. */
const schema = new Schema({
  shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: { type: Schema.Types.ObjectId, required: true },
  kind: { type: String, enum: stockKinds, required: true },
  available: { type: Number, default: 0, required: true },
  reserved: { type: Number, default: 0, required: true },
  damaged: { type: Number, default: 0, required: true },
  unitCost: Number,
  order: String,
  note: String,
  by: { type: Schema.Types.ObjectId, ref: "User" },
  at: { type: Date, default: Date.now, required: true, immutable: true },
});
schema.index({ productId: 1, at: -1 });
schema.index({ shopId: 1, kind: 1, at: -1 });
lockRecords(schema);
export const StockMove = model("StockMove", schema);
