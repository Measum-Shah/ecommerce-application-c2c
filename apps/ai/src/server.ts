import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { cut, fetchCutOut, looks, meaning, sort, warmUp } from "./models.ts";

const settings = path.resolve(import.meta.dirname, "../../../.env");
if (fs.existsSync(settings)) process.loadEnvFile(settings);
const port = Number(process.env.AI_PORT || 4001);
const LIMIT = 10 * 1024 * 1024;

let state: "starting" | "ready" | "failed" = "starting";

async function read(request: http.IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > LIMIT) throw new Error("too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/* One heavy job at a time, so a busy moment slows this service down instead of the whole computer. */
let last: Promise<unknown> = Promise.resolve();
const queue = <T>(job: () => Promise<T>) => {
  const next = last.then(job, job);
  last = next.catch(() => {});
  return next;
};

const jobs: Record<string, (body: Buffer) => Promise<object | Buffer>> = {
  "/meaning": async (body) => {
    const { texts } = JSON.parse(body.toString()) as { texts?: unknown };
    if (!Array.isArray(texts) || texts.length > 64 || !texts.every((t) => typeof t === "string")) throw new Error("bad input");
    return { vectors: await meaning(texts.map((t: string) => t.slice(0, 2000))) };
  },
  "/looks": async (body) => ({ vector: await looks(body) }),
  "/sort": sort,
  "/cut": cut,
};

export const server = http.createServer((request, response) => {
  const reply = (status: number, body: object | Buffer) => {
    const bytes = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
    response.writeHead(status, { "content-type": Buffer.isBuffer(body) ? "image/png" : "application/json", "content-length": bytes.length });
    response.end(bytes);
  };
  if (request.url === "/health") return reply(200, { state });
  const job = request.method === "POST" ? jobs[request.url ?? ""] : undefined;
  if (!job) return reply(404, { error: "not found" });
  read(request).then((body) => queue(() => job(body))).then((result) => reply(200, result)).catch((error: unknown) => {
    console.error(`${request.url}: ${error instanceof Error ? error.message : String(error)}`);
    reply(422, { error: "That couldn't be read." });
  });
});

/** Keeps trying, so the site gains its smart features as soon as the models have downloaded. */
async function start() {
  for (let wait = 15; state !== "ready"; wait = Math.min(wait * 2, 600)) {
    try {
      await warmUp();
      state = "ready";
      console.log("Smart features are ready.");
      // Not in the queue: a slow download must not hold up search.
      await fetchCutOut().catch(() => console.log("The background removal model will download when it is first used."));
    } catch (error) {
      state = "failed";
      console.log(`The models haven't downloaded yet (${error instanceof Error ? error.message.slice(0, 120) : "unknown problem"}). The site works without them. Trying again in ${wait} seconds.`);
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    }
  }
}

// Only this computer can reach it unless told otherwise. The API is its only visitor.
server.listen(port, process.env.AI_HOST || "127.0.0.1", () => {
  console.log(`AI service on http://localhost:${port}. The first start downloads about 330 MB of models.`);
  void start();
});
