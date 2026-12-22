import { model, Schema } from "mongoose";

const schema = new Schema(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    file: { type: String, required: true, unique: true },
    /** Names of the version with the background removed, once it exists. */
    cutFile: String,
    cutWidth: Number,
    cutHeight: Number,
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { timestamps: true },
);
export const Photo = model("Photo", schema);
