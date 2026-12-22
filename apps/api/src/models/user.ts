import { addressSchema } from "./order.ts";
import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["member", "admin"], default: "member", required: true },
    emailVerifiedAt: Date,
    /** Two-step login. `lastUsed` stops a code from working twice. */
    twoStep: { type: new Schema({ on: Boolean, secret: String, lastUsed: { type: Number, default: 0 } }, { _id: false }), select: false },
    /** The last delivery address used, to fill in next time. */
    address: addressSchema,
  },
  { timestamps: true },
);

export const User = model("User", schema);
export type UserDoc = HydratedDocument<InferSchemaType<typeof schema>>;

export const showUser = (u: UserDoc) => ({ id: u.id as string, name: u.name, email: u.email, role: u.role, verified: Boolean(u.emailVerifiedAt) });
