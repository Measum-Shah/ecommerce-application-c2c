import { api } from "~/lib/api.server";
import type { Product } from "~/lib/catalog";
import type { Route } from "./+types/suggest";

/** Results while someone is still typing. These aren't kept in their history. */
export async function loader({ request }: Route.LoaderArgs) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  const found = q ? await api<{ products: Product[]; total: number }>(request, `/catalog/products?size=5&typing=1&q=${encodeURIComponent(q)}`) : null;
  return { q, products: found?.ok ? found.data.products : [], total: found?.ok ? found.data.total : 0 };
}
