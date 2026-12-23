import path from "node:path";
import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, env, pipeline, RawImage } from "@huggingface/transformers";

/*
 * Four small open models. They download once, then run on this computer
 * without the internet, a graphics card or anyone's API.
 *
 *   words   paraphrase-multilingual-MiniLM-L12-v2 (Apache 2.0)   118 MB
 *   looks   CLIP ViT-B/32, picture and label halves (MIT)         153 MB
 *   cutout  ormbg (Apache 2.0)                                     43 MB
 */
env.cacheDir = process.env.MODEL_DIR ?? path.resolve(import.meta.dirname, "../.models");

const CLIP = "Xenova/clip-vit-base-patch32";

/** Loads something the first time it is needed. A failed download is tried again next time. */
function once<T>(load: () => Promise<T>) {
  let value: Promise<T> | undefined;
  const get = () => (value ??= load().catch((error: unknown) => { value = undefined; throw error; }));
  return Object.assign(get, { forget: () => { const old = value; value = undefined; return old; } });
}

const words = once(() => pipeline("feature-extraction", "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { dtype: "q8" }));
const eyes = once(async () => ({ processor: await AutoProcessor.from_pretrained(CLIP), model: await CLIPVisionModelWithProjection.from_pretrained(CLIP, { dtype: "q8" }) }));
const labels = once(async () => ({ tokenizer: await AutoTokenizer.from_pretrained(CLIP), model: await CLIPTextModelWithProjection.from_pretrained(CLIP, { dtype: "q8" }) }));
const scissors = once(() => pipeline("background-removal", "onnx-community/ormbg-ONNX", { dtype: "q8" }));

const unit = (v: number[]) => { const size = Math.hypot(...v) || 1; return v.map((n) => n / size); };
const dot = (a: number[], b: number[]) => a.reduce((n, x, i) => n + x * b[i]!, 0);
const open = (bytes: Buffer) => RawImage.fromBlob(new Blob([new Uint8Array(bytes)]));

/** What a text means, as 384 numbers. Works across languages. */
export async function meaning(texts: string[]): Promise<number[][]> {
  const model = await words();
  return ((await model(texts, { pooling: "mean", normalize: true })) as { tolist(): number[][] }).tolist();
}

/** What a picture looks like, as 512 numbers. */
export async function looks(bytes: Buffer): Promise<number[]> {
  const { processor, model } = await eyes();
  const picture = await open(bytes);
  if (picture.channels === 4) flatten(picture);
  const { image_embeds } = await model(await processor(picture.rgb()));
  return unit((image_embeds.tolist() as number[][])[0]!);
}

/** Transparent pictures are laid on light grey, so the hidden colours behind them don't count. */
function flatten(picture: RawImage) {
  const d = picture.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]! / 255;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k]! * a + 235 * (1 - a));
    d[i + 3] = 255;
  }
}

const kinds: Record<string, string[]> = {
  Electronics: ["a camera", "a phone", "a radio", "a television", "headphones", "a computer", "an electronic device"],
  Home: ["a chair", "a lamp", "a vase", "a kettle", "furniture", "kitchenware", "a clock"],
  Play: ["a ball", "a toy", "a musical instrument", "a board game", "sports equipment", "a bicycle"],
  Wear: ["shoes", "clothes", "eyeglasses", "a watch", "a bag", "a suitcase", "jewellery"],
  Tools: ["a power drill", "a hammer", "a screwdriver", "a saw", "a spade", "a toolbox"],
  Books: ["a book", "a stack of books", "a magazine", "a notebook"],
};
const kindVectors = once(async () => {
  const { tokenizer, model } = await labels();
  const flat = Object.entries(kinds).flatMap(([name, list]) => list.map((label) => ({ name, label })));
  const { text_embeds } = await model(tokenizer(flat.map((f) => `a photo of ${f.label}`), { padding: true, truncation: true }));
  const vectors = (text_embeds.tolist() as number[][]).map(unit);
  return flat.map((f, i) => ({ ...f, vector: vectors[i]! }));
});

/** How likely a picture belongs in each department, and the label that fits it best. */
export async function sort(bytes: Buffer) {
  const [picture, all] = await Promise.all([looks(bytes), kindVectors()]);
  const raw = all.map((k) => ({ ...k, score: Math.exp(100 * dot(picture, k.vector)) }));
  const total = raw.reduce((n, k) => n + k.score, 0);
  const departments = Object.keys(kinds).map((name) => ({ name, score: raw.filter((k) => k.name === name).reduce((n, k) => n + k.score, 0) / total })).sort((a, b) => b.score - a.score);
  return { departments, label: raw.sort((a, b) => b.score - a.score)[0]!.label.replace(/^an? /, "") };
}

let idle: NodeJS.Timeout | undefined;
/** The picture with its background removed, as a PNG. This model is large in memory, so it leaves when nobody needs it. */
export async function cut(bytes: Buffer): Promise<Buffer> {
  clearTimeout(idle);
  const model = await scissors();
  const result = await model((await open(bytes)).rgb());
  idle = setTimeout(() => void scissors.forget()?.then((m) => m.dispose()).catch(() => {}), 5 * 60_000);
  idle.unref();
  const picture = Array.isArray(result) ? result[0]! : result;
  return picture.toSharp().png().toBuffer();
}

/** Downloads the cut-out model ahead of time, so the first seller to use it doesn't wait. It isn't kept in memory. */
export async function fetchCutOut() {
  const model = await scissors();
  if (idle) return; // Someone is already using it.
  scissors.forget();
  await model.dispose();
}

/** Downloads and starts what everyday pages need. The rest waits until it is asked for. */
export async function warmUp() {
  await meaning(["ready"]);
  await eyes();
  await kindVectors();
}
