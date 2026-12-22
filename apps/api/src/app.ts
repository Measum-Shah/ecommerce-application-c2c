import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { ApiError, handleErrors, notFound } from "./lib/errors.ts";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // The website runs beside the API and passes the visitor's address on.
  app.set("trust proxy", "loopback");
  app.use(helmet());

  app.get("/health", (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });

  // Browsers can't add this header from another site without permission, so forged requests stop here.
  app.use((req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("x-allkind") !== "1") throw new ApiError(403, "forbidden", "This request did not come from Allkind.");
    next();
  });
  app.use(express.json({ limit: "100kb" }));

  app.use(notFound);
  app.use(handleErrors);
  return app;
}
