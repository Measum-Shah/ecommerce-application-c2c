import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const schema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    name: { type: String, required: true },
    /** Lower-case name, so two shops can't differ only by capitals. */
    nameKey: { type: String, required: true, unique: true },
    city: { type: String, required: true },
    about: { type: String, required: true },
    logo: String,
    /** Flat delivery charge for one parcel, in paisa. */
    delivery: { type: Number, default: 25_000, min: 0, required: true },
    sample: Boolean,
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending", required: true, index: true },
    /** Why an admin rejected or suspended the shop. */
    reason: String,
    /** Set when screening found something an admin should read closely. */
    flag: String,
    decidedAt: Date,
  },
  { timestamps: true },
);

export const Shop = model("Shop", schema);
export type ShopDoc = HydratedDocument<InferSchemaType<typeof schema>>;
export const nameKey = (name: string) => name.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

export const showShop = (s: ShopDoc) => ({ id: s.id as string, name: s.name, city: s.city, about: s.about, logo: s.logo ?? null, delivery: s.delivery, status: s.status, reason: s.reason ?? null, createdAt: s.createdAt.toISOString() });
