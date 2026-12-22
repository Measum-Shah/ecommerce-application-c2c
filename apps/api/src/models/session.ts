import { model, Schema } from "mongoose";

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  token: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
export const Session = model("Session", schema);

const linkSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  purpose: { type: String, enum: ["verify", "reset"], required: true },
  token: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
/** Single-use links sent by email. */
export const EmailLink = model("EmailLink", linkSchema);
