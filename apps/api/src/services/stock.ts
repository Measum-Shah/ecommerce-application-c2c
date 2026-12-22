import type { ClientSession, Types } from "mongoose";
import { ApiError } from "../lib/errors.ts";
import { Product } from "../models/product.ts";
import { StockMove, type StockKind } from "../models/stock.ts";

type Change = {
  productId: Types.ObjectId | string; variantId: Types.ObjectId | string; kind: StockKind;
  available?: number; reserved?: number; damaged?: number;
  unitCost?: number; order?: string; note?: string; by?: Types.ObjectId; at?: Date;
};

/** The only way any count changes. Updates the number and writes its history together. */
export async function moveStock(session: ClientSession, change: Change) {
  const { available = 0, reserved = 0, damaged = 0 } = change;
  const product = await Product.findById(change.productId).session(session);
  const variant = product?.variants.id(change.variantId);
  if (!product || !variant) throw new ApiError(404, "not_found", "That product no longer exists.");
  if (variant.available + available < 0) throw new ApiError(409, "no_stock", variant.available === 0 ? `${product.title} has just sold out.` : `Only ${variant.available} of ${product.title} left.`);
  if (variant.reserved + reserved < 0 || variant.damaged + damaged < 0) throw new ApiError(409, "count", "That would take a count below zero.");

  if (change.kind === "bought" && change.unitCost !== undefined) {
    const before = variant.available + variant.reserved;
    variant.cost = Math.round((before * variant.cost + available * change.unitCost) / Math.max(1, before + available));
  }
  variant.available += available;
  variant.reserved += reserved;
  variant.damaged += damaged;
  await product.save({ session });
  await StockMove.create([{ ...change, shopId: product.shopId, available, reserved, damaged }], { session });
  return { product, variant };
}
