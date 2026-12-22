import { data } from "react-router";
import { api } from "~/lib/api.server";
import type { Route } from "./+types/photos";

export async function action({ request }: Route.ActionArgs) {
  const sent = await request.formData();
  const photo = sent.get("photo");
  if (!(photo instanceof File)) return Response.json({ error: { code: "bad_upload", message: "Choose a picture first." } }, { status: 422 });
  const body = new FormData();
  body.set("photo", photo);
  const reply = await api(request, "/photos", { method: "POST", body });
  return reply.ok ? Response.json(reply.data) : Response.json({ error: reply.error }, { status: reply.status });
}
export const loader = () => { throw data(null, { status: 404 }); };
