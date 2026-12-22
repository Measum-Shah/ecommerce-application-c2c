import { model, Schema } from "mongoose";

/** Makes a collection add-only: entries can be written, never changed or removed. */
export function lockRecords(target: Schema<any>) {
  for (const change of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"] as const) {
    target.pre(change as "updateOne", () => {
      throw new Error("These records can't be changed. Add a correcting entry instead.");
    });
  }
}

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
lockRecords(schema);
export const Audit = model("Audit", schema);
