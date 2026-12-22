import { Link, redirect } from "react-router";
import { SellerDesk } from "~/components/seller-desk";
import { needUser } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/today";

export const meta: Route.MetaFunction = () => [{ title: `Today | ${brand.name} for sellers` }];

export async function loader({ request }: Route.LoaderArgs) {
  const { user, shop } = await needUser(request);
  if (user.role === "admin") throw redirect("/admin");
  if (!shop) throw redirect("/seller/open");
  return { shop };
}

export default function Today({ loaderData: { shop } }: Route.ComponentProps) {
  const [title, message, colour] = {
    pending: ["Nearly open", "We're looking at your shop. You'll get an email as soon as there's a decision.", "#ffd21f"],
    approved: ["You're open", "Your shop is approved. Adding products comes in the next phase.", "#8fdcb9"],
    rejected: ["Not yet", `Your shop needs a change before it can open: ${shop.reason}`, "#ff6a2b"],
    suspended: ["On hold", `Your shop is suspended: ${shop.reason}`, "#ff6a2b"],
  }[shop.status] as [string, string, string];
  return (
    <SellerDesk
      shop={shop} tasks={[]} sales={[]} refunds={0} emptyTitle={title}
      notice={
        <div className="text-ink" style={{ background: colour }}>
          <p role="status" className="wrap flex flex-wrap items-baseline gap-x-6 gap-y-2 py-4 text-lg">
            {message}
            {shop.status === "rejected" && <Link to="/seller/shop" className="font-semibold underline underline-offset-4">Change my shop</Link>}
            {(shop.status === "pending" || shop.status === "approved") && <Link to="/seller/example" className="font-semibold underline underline-offset-4">See an example day</Link>}
          </p>
        </div>
      }
    />
  );
}
