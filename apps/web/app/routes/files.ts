import type { Route } from "./+types/files";

const API = process.env.API_URL ?? "http://localhost:4000";

/** Passes uploaded pictures through, so the website works from one address. */
export async function loader({ params }: Route.LoaderArgs) {
  if (!/^[0-9a-f-]{36}(-s)?\.webp$/.test(params.file)) return new Response(null, { status: 404 });
  const response = await fetch(`${API}/files/${params.file}`).catch(() => null);
  if (!response?.ok) return new Response(null, { status: response ? 404 : 503 });
  return new Response(response.body, { headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
