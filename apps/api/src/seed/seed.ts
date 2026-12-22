import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.ts";
import { together } from "../lib/db-helpers.ts";
import { hashPassword } from "../lib/secrets.ts";
import { Product } from "../models/product.ts";
import { nameKey, Shop } from "../models/shop.ts";
import { User } from "../models/user.ts";
import { moveStock } from "../services/stock.ts";
import { products, sellers } from "./catalog.ts";
import shots from "./shots.json" with { type: "json" };

const day = 24 * 60 * 60 * 1000;

/** Fills an empty database with sample shops, so there is something to look at. */
export async function seed() {
  if (await Shop.exists({})) return false;
  const password = randomBytes(9).toString("base64url");
  const passwordHash = await hashPassword(password);
  const shops = new Map<string, InstanceType<typeof Shop>>();
  for (const s of sellers) {
    const owner = await User.create({ name: s.name, email: `${s.id}@sample.example`, passwordHash, emailVerifiedAt: new Date() });
    shops.set(s.id, await Shop.create({ ownerId: owner._id, name: s.name, nameKey: nameKey(s.name), city: s.city, about: s.about.charAt(0).toUpperCase() + s.about.slice(1) + ".", delivery: s.delivery, status: "approved", decidedAt: new Date(), sample: true }));
  }
  for (const [i, p] of products.entries()) {
    const shop = shops.get(p.sellerId)!;
    const [width, height] = shots[p.slug as keyof typeof shots] as [number, number];
    await together(async (session) => {
      const product = new Product({
        shopId: shop._id, slug: p.slug, title: p.name, department: p.department, condition: p.condition, wear: p.wear, summary: p.summary, facts: p.facts.map(([name, value]) => ({ name, value })), tags: p.terms.split(" "),
        photos: [{ src: `/things/${p.slug}.webp`, small: `/things/${p.slug}-s.webp`, width, height, cut: true }], model: `/models/${p.slug}.glb`,
        price: p.price, was: p.was, optionName: p.optionName, variants: p.options.map((o) => ({ label: o.label })), status: "live", visible: true, createdAt: new Date(Date.now() - (i + 40) * day),
      });
      await product.save({ session });
      for (const [k, o] of p.options.entries())
        if (o.stock) await moveStock(session, { productId: product._id, variantId: product.variants[k]!._id, kind: "bought", available: o.stock, unitCost: Math.round((p.price * 0.6) / 100) * 100, note: "Opening stock", by: shop.ownerId, at: new Date(Date.now() - 40 * day) });
    });
  }
  const logins = `Sample sellers. All use the password: ${password}\n\n${sellers.map((s) => `${s.name}: ${s.id}@sample.example`).join("\n")}\n`;
  fs.mkdirSync(config.DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(config.DATA_DIR, "sample-logins.txt"), logins);
  console.log(`\nAdded sample shops and products.\n${logins}`);
  return true;
}
