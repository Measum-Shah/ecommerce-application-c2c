import { model, Schema } from "mongoose";

const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true }) as const;

const review = new Schema({ productId: { ...ref("Product"), index: true }, shopId: ref("Shop"), buyerId: ref("User"), rating: { type: Number, required: true, min: 1, max: 5 }, text: { type: String, default: "" }, /** What it praises and complains about, worked out by the AI service. */ themes: [new Schema({ word: String, good: Boolean }, { _id: false })], read: { type: Boolean, default: false } }, { timestamps: true });
review.index({ productId: 1, buyerId: 1 }, { unique: true });
export const Review = model("Review", review);

const question = new Schema({ productId: { ...ref("Product"), index: true }, shopId: { ...ref("Shop"), index: true }, askerId: ref("User"), text: { type: String, required: true }, answer: String, answeredAt: Date }, { timestamps: true });
export const Question = model("Question", question);

const report = new Schema({ productId: ref("Product"), /** Left out when the system noticed something itself. */ reporterId: { type: Schema.Types.ObjectId, ref: "User" }, automatic: Boolean, reason: { type: String, required: true }, open: { type: Boolean, default: true, index: true } }, { timestamps: true });
report.index({ productId: 1, reporterId: 1 }, { unique: true });
export const Report = model("Report", report);

/** What someone looked at and searched for. Deleted after 180 days, or whenever they ask. */
const activity = new Schema({ userId: { ...ref("User"), index: true }, kind: { type: String, enum: ["view", "search"], required: true }, productId: { type: Schema.Types.ObjectId, ref: "Product" }, query: String, at: { type: Date, default: Date.now, required: true, expires: 180 * 24 * 3600 } });
activity.index({ userId: 1, kind: 1, at: -1 });
export const Activity = model("Activity", activity);

/** Search words that found nothing, so the synonym list can grow. Not linked to a person. */
export const LostSearch = model("LostSearch", new Schema({ query: { type: String, required: true, unique: true }, times: { type: Number, default: 0 }, last: Date }));
