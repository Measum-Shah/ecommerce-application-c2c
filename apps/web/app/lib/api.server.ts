import { data, redirect } from "react-router";

const API = process.env.API_URL ?? "http://localhost:4000";

export type User = { id: string; name: string; email: string; role: "member" | "admin"; verified: boolean };
export type Shop = { id: string; name: string; city: string; about: string; logo: string | null; status: "pending" | "approved" | "rejected" | "suspended"; reason: string | null; createdAt: string };
export type Problem = { code: string; message: string; fields?: Record<string, string> };
type Reply<T> = { ok: true; data: T; headers: Headers } | { ok: false; status: number; error: Problem; headers: Headers };

const offline: Problem = { code: "offline", message: "We can't reach our server right now. Try again in a minute." };

/** Calls the API for the person who made this request, passing their cookie along. */
export async function api<T = unknown>(request: Request, path: string, options: { method?: string; body?: unknown } = {}): Promise<Reply<T>> {
  const headers = new Headers({ "x-allkind": "1" });
  for (const name of ["cookie", "x-forwarded-for"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const form = options.body instanceof FormData ? options.body : null;
  if (options.body && !form) headers.set("content-type", "application/json");

  const back = new Headers();
  let response: Response;
  try {
    response = await fetch(API + path, {
      method: options.method ?? (options.body ? "POST" : "GET"),
      headers, body: form ?? (options.body ? JSON.stringify(options.body) : undefined), signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, status: 503, error: offline, headers: back };
  }
  for (const cookie of response.headers.getSetCookie()) back.append("set-cookie", cookie);
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return { ok: true, data: body as T, headers: back };
  return { ok: false, status: response.status, error: (body as { error?: Problem } | null)?.error ?? offline, headers: back };
}

/** Who is visiting. If the API is down, everyone can still look around. */
export async function whoIs(request: Request) {
  const reply = await api<{ user: User | null; shop: Shop | null }>(request, "/auth/me");
  return reply.ok ? { ...reply.data, down: false } : { user: null, shop: null, down: true };
}

/** Only paths on this site, so a link can't send people somewhere else after login. */
export function safeNext(next: FormDataEntryValue | null, otherwise = "/account") {
  if (typeof next !== "string" || !next.startsWith("/")) return otherwise;
  const url = new URL(next, "http://here.invalid");
  return url.host === "here.invalid" ? url.pathname + url.search : otherwise;
}

export async function needUser(request: Request) {
  const who = await whoIs(request);
  if (who.down) throw data(null, { status: 503 });
  if (!who.user) {
    const { pathname, search } = new URL(request.url);
    throw redirect(`/login?next=${encodeURIComponent(pathname.replace(/\.data$/, "") + search)}`);
  }
  return { user: who.user, shop: who.shop };
}

export async function needAdmin(request: Request) {
  const who = await needUser(request);
  if (who.user.role !== "admin") throw data(null, { status: 404 });
  return who.user;
}

/** Turns a failed reply into something a form can show. */
export const failed = (reply: { status: number; error: Problem }, values: Record<string, string> = {}) => data({ error: reply.error, values }, { status: reply.status });

export const text = (form: FormData, name: string) => String(form.get(name) ?? "");
