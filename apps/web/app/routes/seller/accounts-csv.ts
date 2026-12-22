import { needSeller } from "~/lib/api.server";
import type { Route } from "./+types/accounts-csv";

export async function loader({ request }: Route.LoaderArgs) {
  await needSeller(request);
  const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/shop/desk/money.csv${new URL(request.url).search}`, { headers: { cookie: request.headers.get("cookie") ?? "" } }).catch(() => null);
  if (!response?.ok) return new Response("The statement isn't available right now.", { status: 503 });
  return new Response(response.body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="allkind-statement.csv"', "cache-control": "no-store" } });
}
