import { model, Schema } from "mongoose";
import { lockRecords } from "./audit.ts";

/*
 * Double-entry bookkeeping in whole paisa. Accounts:
 *   cash         money Allkind really has
 *   held         buyers' online payments waiting for delivery
 *   commission   what Allkind has earned
 *   shop:<id>    one seller. Credit means Allkind owes them, debit means they owe Allkind.
 */
const line = new Schema({ account: { type: String, required: true }, debit: { type: Number, default: 0, min: 0, required: true }, credit: { type: Number, default: 0, min: 0, required: true } }, { _id: false });

const schema = new Schema({
  /** Names the event, such as "delivered:10001-A". It can only ever be recorded once. */
  key: { type: String, required: true, unique: true },
  kind: { type: String, enum: ["payment", "sale", "refund", "settlement"], required: true },
  lines: { type: [line], required: true },
  shopId: { type: Schema.Types.ObjectId, ref: "Shop", index: true },
  order: String,
  note: String,
  at: { type: Date, default: Date.now, required: true, immutable: true },
});
schema.index({ "lines.account": 1, at: 1 });
schema.pre("validate", function () {
  const debit = this.lines.reduce((n, l) => n + l.debit, 0);
  const credit = this.lines.reduce((n, l) => n + l.credit, 0);
  if (debit !== credit || debit === 0) throw new Error(`Entry ${this.key} doesn't balance: ${debit} and ${credit}`);
  if (this.lines.some((l) => !Number.isInteger(l.debit) || !Number.isInteger(l.credit) || (l.debit > 0 && l.credit > 0))) throw new Error(`Entry ${this.key} has a bad line`);
});
lockRecords(schema);
export const Entry = model("LedgerEntry", schema);

/** Rent, packaging, ads: a seller's own costs. Private to them and not part of the ledger. */
export const Expense = model("Expense", new Schema({ shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true }, what: { type: String, required: true }, amount: { type: Number, required: true, min: 1 }, at: { type: Date, default: Date.now, required: true } }));
