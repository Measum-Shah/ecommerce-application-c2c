import { data } from "react-router";
import { api } from "~/lib/api.server";
import type { Route } from "./+types/assist";

/** Help while writing a listing: department, search words, price range and cut-outs. */
export async function action({ request }: Route.ActionArgs) {
  const { task, ...body } = (await request.json().catch(() => ({}))) as { task?: string };
  if (task !== "suggest" && task !== "cut") throw data(null, { status: 400 });
  const reply = await api(request, `/shop/products/${task}`, { body });
  return reply.ok ? Response.json(reply.data) : Response.json({ error: reply.error }, { status: reply.status });
}
export const loader = () => { throw data(null, { status: 404 }); };
