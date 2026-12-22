import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { config } from "./config.ts";
import { ApiError, handleErrors, notFound } from "./lib/errors.ts";
import { readUser } from "./middleware/auth.ts";
import { admin } from "./routes/admin.ts";
import { auth } from "./routes/auth.ts";
import { catalog } from "./routes/catalog.ts";
import { photos } from "./routes/photos.ts";
import { orders } from "./routes/orders.ts";
import { desk } from "./routes/seller.ts";
import { products } from "./routes/products.ts";
import { shop } from "./routes/shop.ts";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // The website runs beside the API and passes the visitor's address on.
  app.set("trust proxy", config.TRUST_PROXY === "1" ? "loopback, uniquelocal" : "loopback");
  app.use(helmet());

  app.get("/health", (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });

  app.use("/files", express.static(config.UPLOAD_DIR, { index: false, immutable: true, maxAge: "365d", redirect: false }));

  // Browsers can't add this header from another site without permission, so forged requests stop here.
  app.use((req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("x-allkind") !== "1") throw new ApiError(403, "forbidden", "This request did not come from Allkind.");
    next();
  });
  app.use(express.json({ limit: "100kb" }));

  app.use(readUser);
  app.use("/auth", auth);
  app.use("/catalog", catalog);
  app.use("/shop/products", products);
  app.use("/shop/desk", desk);
  app.use("/shop", shop);
  app.use("/orders", orders);
  app.use("/photos", photos);
  app.use("/admin", admin);

  app.use(notFound);
  app.use(handleErrors);
  return app;
}
