import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true }) as const;

export const addressSchema = new Schema({ name: { type: String, required: true }, phone: { type: String, required: true }, city: { type: String, required: true }, street: { type: String, required: true } }, { _id: false });

/** What the buyer sees as one order. */
const orderSchema = new Schema(
  {
    number: { type: Number, required: true, unique: true },
    buyerId: { ...ref("User"), index: true },
    /** Made by the checkout page. Sending it twice can't create two orders. */
    key: { type: String, required: true },
    address: { type: addressSchema, required: true },
    note: String,
    total: { type: Number, required: true },
    payment: { type: String, enum: ["cash", "online"], required: true },
    paid: { type: Boolean, default: false, required: true },
    /** Unpaid online orders give their stock back after this. */
    payBy: Date,
  },
  { timestamps: true },
);
orderSchema.index({ buyerId: 1, key: 1 }, { unique: true });
export const Order = model("Order", orderSchema);
export type OrderDoc = HydratedDocument<InferSchemaType<typeof orderSchema>>;

const item = new Schema({
  productId: ref("Product"), variantId: { type: Schema.Types.ObjectId, required: true },
  // Copied at the time of purchase, so later edits never change an old order.
  title: { type: String, required: true }, slug: { type: String, required: true }, option: String, photo: String, small: String,
  price: { type: Number, required: true }, unitCost: { type: Number, required: true }, qty: { type: Number, required: true, min: 1 }, returned: { type: Number, default: 0 },
});

export const partStatuses = ["unpaid", "placed", "packed", "shipped", "delivered", "cancelled", "refused"] as const;
export type PartStatus = (typeof partStatuses)[number];

/** One seller's share of an order. Each one moves on its own. */
const partSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    orderId: { ...ref("Order"), index: true },
    shopId: ref("Shop"),
    buyerId: ref("User"),
    items: { type: [item], required: true },
    goods: { type: Number, required: true },
    delivery: { type: Number, required: true },
    commissionPercent: { type: Number, required: true },
    refunded: { type: Number, default: 0, required: true },
    payment: { type: String, enum: ["cash", "online"], required: true },
    status: { type: String, enum: partStatuses, required: true },
    courier: String,
    tracking: String,
    deliveredAt: Date,
    /** A refused parcel came back, and nobody has checked its contents yet. */
    toInspect: { type: Boolean, default: false },
    history: [new Schema({ status: { type: String, required: true }, at: { type: Date, default: Date.now, required: true }, by: String, note: String }, { _id: false })],
  },
  { timestamps: true },
);
partSchema.index({ shopId: 1, status: 1, createdAt: -1 });
partSchema.index({ shopId: 1, deliveredAt: -1 });
partSchema.index({ buyerId: 1, status: 1 });
export const Part = model("OrderPart", partSchema);
export type PartDoc = HydratedDocument<InferSchemaType<typeof partSchema>>;

const returnSchema = new Schema(
  {
    partId: { ...ref("OrderPart"), index: true },
    shopId: { ...ref("Shop"), index: true },
    buyerId: ref("User"),
    itemId: { type: Schema.Types.ObjectId, required: true },
    qty: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true },
    refund: { type: Number, required: true },
    status: { type: String, enum: ["asked", "accepted", "declined", "disputed", "refunded", "closed"], default: "asked", required: true, index: true },
    answer: String,
    dispute: String,
    ruling: String,
  },
  { timestamps: true },
);
export const Return = model("Return", returnSchema);
export type ReturnDoc = HydratedDocument<InferSchemaType<typeof returnSchema>>;

const Counter = model("Counter", new Schema({ _id: String, value: { type: Number, default: 10_000 } }));
export async function nextNumber(session?: import("mongoose").ClientSession) {
  const next = await Counter.findByIdAndUpdate("order", [{ $set: { value: { $add: [{ $ifNull: ["$value", 10_000] }, 1] } } }], { upsert: true, returnDocument: "after", session, updatePipeline: true });
  return next!.value!;
}
