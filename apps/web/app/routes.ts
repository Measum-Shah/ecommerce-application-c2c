import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  layout("routes/store-layout.tsx", [index("routes/home.tsx"), route("p/:slug", "routes/product.tsx")]),
  route("seller", "routes/seller.tsx"),
] satisfies RouteConfig;
