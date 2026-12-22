import { model, Schema } from "mongoose";

/** A permanent record of who did what. Entries are only ever added. */
const schema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now, required: true, immutable: true },
  },
);
schema.index({ at: -1 });
for (const change of ["updateOne", "updateMany", "findOneAndUpdate", "deleteOne", "deleteMany", "findOneAndDelete"] as const) {
  schema.pre(change, () => {
    throw new Error("Audit entries can't be changed");
  });
}
export const Audit = model("Audit", schema);
