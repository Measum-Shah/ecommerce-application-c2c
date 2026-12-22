import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";

/** An error that is safe and useful to show to the person. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string> | undefined;
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const notFound: RequestHandler = () => {
  throw new ApiError(404, "not_found", "There is nothing here.");
};

export const handleErrors: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      fields[String(issue.path[0] ?? "form")] ??= issue.message;
      // A field inside a group, such as the phone number in an address, is also named on its own.
      if (issue.path.length === 2 && typeof issue.path[1] === "string") fields[issue.path[1]] ??= issue.message;
    }
    return void res.status(422).json({ error: { code: "invalid", message: "Check the marked fields.", fields } });
  }
  if (error instanceof ApiError) return void res.status(error.status).json({ error: { code: error.code, message: error.message, fields: error.fields } });
  if (error instanceof multer.MulterError) {
    const tooBig = error.code === "LIMIT_FILE_SIZE";
    return void res.status(tooBig ? 413 : 422).json({ error: { code: "bad_upload", message: tooBig ? "That picture is over 8 MB. Choose a smaller one." : "Send one picture at a time." } });
  }
  if (error?.type === "entity.parse.failed" || error?.type === "entity.too.large") return void res.status(400).json({ error: { code: "bad_request", message: "The request could not be read." } });
  console.error(error);
  res.status(500).json({ error: { code: "server", message: "Something broke on our side. Try again in a minute." } });
};
