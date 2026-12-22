import { redirect } from "react-router";
import { api } from "~/lib/api.server";
import type { Route } from "./+types/logout";

export const loader = () => redirect("/");

export async function action({ request }: Route.ActionArgs) {
  const reply = await api(request, "/auth/logout", { method: "POST" });
  return redirect("/", { headers: reply.headers });
}
