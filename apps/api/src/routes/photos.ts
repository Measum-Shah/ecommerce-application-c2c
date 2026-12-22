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
import { Shop } from "../models/shop.ts";

export const photos = Router();
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 5 } }).single("photo");
const place = (file: string) => path.join(config.UPLOAD_DIR, file);
const LIMIT = 500;

photos.post("/", needShop, receive, async (req, res) => {
  if (!req.file) throw new ApiError(422, "bad_upload", "Choose a picture to upload.");
  if ((await Photo.countDocuments({ shopId: req.shop!._id })) >= LIMIT) throw new ApiError(409, "full", `A shop can keep ${LIMIT} pictures. Delete some first.`);

  let made;
  try {
    // Reads the real contents, whatever the file calls itself. Redrawing the
    // picture also drops anything hidden in it, such as the place it was taken.
    const picture = sharp(req.file.buffer, { limitInputPixels: 50_000_000 });
    const { format } = await picture.metadata();
    if (!["jpeg", "png", "webp", "heif"].includes(format ?? "")) throw new Error("format");
    made = await picture.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new ApiError(422, "bad_upload", "That file isn't a picture we can read. Use a JPG, PNG or WebP.");
  }
  const file = `${randomUUID()}.webp`;
  await fs.mkdir(config.UPLOAD_DIR, { recursive: true });
  await fs.writeFile(place(file), made.data);
  const photo = await Photo.create({ shopId: req.shop!._id, file, width: made.info.width, height: made.info.height });
  res.status(201).json({ photo: { file: photo.file, width: photo.width, height: photo.height } });
});

photos.delete("/:file", needShop, async (req, res) => {
  const photo = await Photo.findOneAndDelete({ file: String(req.params.file), shopId: req.shop!._id });
  if (!photo) throw new ApiError(404, "not_found", "There is no such picture in your shop.");
  await Shop.updateOne({ _id: req.shop!._id, logo: photo.file }, { $unset: { logo: 1 } });
  await fs.rm(place(photo.file), { force: true });
  res.status(204).end();
});
