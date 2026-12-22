import { data } from "react-router";
import { api } from "~/lib/api.server";
import type { Product } from "~/lib/catalog";
import type { Route } from "./+types/cart-lines";

/** Fresh prices and stock for a cart kept in the browser. */
export async function action({ request }: Route.ActionArgs) {
  const reply = await api<{ products: Product[] }>(request, "/catalog/lines", { body: await request.json().catch(() => ({})) });
  return reply.ok ? Response.json(reply.data) : Response.json({ error: reply.error }, { status: reply.status });
}
export const loader = () => { throw data(null, { status: 404 }); };
