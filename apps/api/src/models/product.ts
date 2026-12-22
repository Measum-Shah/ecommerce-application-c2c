import { randomBytes } from "node:crypto";
import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";
import { gramsOf, plainText } from "../lib/search.ts";

export const departments = ["Electronics", "Home", "Play", "Wear", "Tools", "Books", "Other"] as const;

const photo = new Schema({
  file: String,
  src: { type: String, required: true },
  small: { type: String, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  /** The background has been removed, so it can float on colour. */
  cut: { type: Boolean, default: false },
}, { _id: false });

const variant = new Schema({
  label: { type: String, required: true },
  available: { type: Number, default: 0, min: 0, required: true },
  reserved: { type: Number, default: 0, min: 0, required: true },
  damaged: { type: Number, default: 0, min: 0, required: true },
  /** Average price paid for the units in hand, in paisa. */
  cost: { type: Number, default: 0, min: 0, required: true },
});

const schema = new Schema(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    department: { type: String, enum: departments, required: true },
    condition: { type: String, enum: ["New", "Used"], required: true },
    wear: String,
    summary: { type: String, required: true },
    facts: [new Schema({ name: { type: String, required: true }, value: { type: String, required: true } }, { _id: false })],
    tags: [String],
    photos: [photo],
    /** Turnable 3D model, when there is one. */
    model: String,
    price: { type: Number, required: true, min: 0 },
    was: Number,
    optionName: String,
    variants: { type: [variant], required: true },
    status: { type: String, enum: ["draft", "live", "paused", "review", "archived"], default: "draft", required: true, index: true },
    /** Live, and from an approved shop. Everything buyers see filters on this. */
    visible: { type: Boolean, default: false, required: true },
    flag: String,
    reason: String,
    ratingSum: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
    text: { type: String, default: "" },
    grams: { type: [String], select: false },
    /** Numbers from the AI service: what the words mean and what the first picture shows. */
    vectors: { type: new Schema({ text: [Number], image: [Number], imageOf: String, at: Date }, { _id: false }), select: false },
    /** Changed since the AI service last read it. */
    toRead: { type: Boolean, default: true },
  },
  { timestamps: true },
);
schema.index({ visible: 1, department: 1, createdAt: -1 });
schema.index({ grams: 1 });
schema.index({ toRead: 1 });

schema.pre("save", function () {
  if (this.isModified(["title", "department", "summary", "tags", "photos"])) this.toRead = true;
  if (!this.isModified(["title", "department", "condition", "summary", "tags", "facts"])) return;
  this.text = [this.title, this.department, this.condition, ...this.tags, this.summary, ...this.facts.map((f) => `${f.name} ${f.value}`)].join(" ");
  this.grams = gramsOf(this.text);
});

export const Product = model("Product", schema);
export type ProductDoc = HydratedDocument<InferSchemaType<typeof schema>>;

export const newSlug = (title: string) => `${plainText(title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "item"}-${randomBytes(3).toString("hex")}`;

/** Fills in the seller details that buyers see. */
export const withShop = { path: "shopId", select: "name city delivery" };

type SellerBit = { _id: unknown; name: string; city: string; delivery: number };

/** What buyers may see. Costs, reserved units and review notes stay out. */
export const showProduct = (p: ProductDoc, shop: SellerBit) => ({
  id: p.id as string, slug: p.slug, name: p.title, department: p.department, condition: p.condition, wear: p.wear ?? null, summary: p.summary,
  facts: p.facts.map((f) => [f.name, f.value] as [string, string]), photos: p.photos.map(showPhoto), model: p.model ?? null, price: p.price, was: p.was ?? null,
  optionName: p.optionName ?? null, options: p.variants.map((v) => ({ id: String(v._id), label: v.label, stock: v.available })),
  seller: { id: String(shop._id), name: shop.name, city: shop.city, delivery: shop.delivery },
  rating: p.ratingCount ? Math.round((p.ratingSum / p.ratingCount) * 10) / 10 : null, ratings: p.ratingCount,
});
export const showPhoto = (x: { src: string; small: string; width: number; height: number; cut: boolean; file?: string | null }) => ({ src: x.src, small: x.small, width: x.width, height: x.height, cut: x.cut, file: x.file ?? null });

/** What its own seller may see. */
export const showOwnProduct = (p: ProductDoc) => ({
  id: p.id as string, slug: p.slug, title: p.title, department: p.department, condition: p.condition, wear: p.wear ?? "", summary: p.summary, facts: p.facts.map((f) => ({ name: f.name, value: f.value })),
  tags: [...p.tags], photos: p.photos.map(showPhoto), price: p.price, was: p.was ?? null, optionName: p.optionName ?? "", status: p.status, reason: p.reason ?? null, sold: p.sold,
  variants: p.variants.map((v) => ({ id: String(v._id), label: v.label, available: v.available, reserved: v.reserved, damaged: v.damaged, cost: v.cost })), updatedAt: p.updatedAt.toISOString(),
});
