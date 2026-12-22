import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import { config } from "../config.ts";
import { ApiError } from "../lib/errors.ts";
import { needShop } from "../middleware/auth.ts";
import { Photo } from "../models/photo.ts";
import { Product } from "../models/product.ts";
import { Shop } from "../models/shop.ts";

export const photos = Router();
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 5 } }).single("photo");
export const place = (file: string) => path.join(config.UPLOAD_DIR, file);
const LIMIT = 500;
export const smallName = (file: string) => file.replace(".webp", "-s.webp");

photos.post("/", needShop, receive, async (req, res) => {
  if (!req.file) throw new ApiError(422, "bad_upload", "Choose a picture to upload.");
  if ((await Photo.countDocuments({ shopId: req.shop!._id })) >= LIMIT) throw new ApiError(409, "full", `A shop can keep ${LIMIT} pictures. Delete some first.`);

  let made;
  let small;
  try {
    // Reads the real contents, whatever the file calls itself. Redrawing the
    // picture also drops anything hidden in it, such as the place it was taken.
    const picture = sharp(req.file.buffer, { limitInputPixels: 50_000_000 });
    const { format } = await picture.metadata();
    if (!["jpeg", "png", "webp", "heif"].includes(format ?? "")) throw new Error("format");
    made = await picture.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    small = await sharp(made.data).resize(420, 420, { fit: "inside" }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new ApiError(422, "bad_upload", "That file isn't a picture we can read. Use a JPG, PNG or WebP.");
  }
  const file = `${randomUUID()}.webp`;
  await fs.mkdir(config.UPLOAD_DIR, { recursive: true });
  await Promise.all([fs.writeFile(place(file), made.data), fs.writeFile(place(smallName(file)), small)]);
  const photo = await Photo.create({ shopId: req.shop!._id, file, width: made.info.width, height: made.info.height });
  res.status(201).json({ photo: { file: photo.file, width: photo.width, height: photo.height } });
});

photos.delete("/:file", needShop, async (req, res) => {
  if (await Product.exists({ shopId: req.shop!._id, "photos.file": String(req.params.file) })) throw new ApiError(409, "in_use", "A product uses this picture. Remove it there first.");
  const photo = await Photo.findOneAndDelete({ file: String(req.params.file), shopId: req.shop!._id });
  if (!photo) throw new ApiError(404, "not_found", "There is no such picture in your shop.");
  await Shop.updateOne({ _id: req.shop!._id, logo: photo.file }, { $unset: { logo: 1 } });
  await Promise.all([photo.file, photo.cutFile].flatMap((f) => (f ? [f, smallName(f)] : [])).map((f) => fs.rm(place(f), { force: true })));
  res.status(204).end();
});
