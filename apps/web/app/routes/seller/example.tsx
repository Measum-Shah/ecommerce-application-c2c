import { Link } from "react-router";
import { SellerDesk } from "~/components/seller-desk";
import { brand } from "~/lib/brand";
import { getSeller } from "~/lib/catalog";
import { rupees } from "~/lib/money";
import { sales, tasks } from "~/lib/seller-day";
import type { Route } from "./+types/example";

export const meta: Route.MetaFunction = () => [{ title: `An example day | ${brand.name} for sellers` }, { name: "robots", content: "noindex" }];

export default function Example() {
  return (
    <SellerDesk
      shop={getSeller("goodbones")} tasks={tasks} sales={sales} refunds={rupees(11200)} demo
      notice={<p className="bg-[#ffd21f] text-ink"><span className="wrap block py-4 text-lg">This is what a busy day looks like. Try packing an order. <Link to="/seller" className="font-semibold underline underline-offset-4">Go to your own shop</Link></span></p>}
    />
  );
}
