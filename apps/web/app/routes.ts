import { type RouteConfig, index, layout, prefix, route } from "@react-router/dev/routes";

export default [
  layout("routes/store-layout.tsx", [
    index("routes/home.tsx"),
    route("p/:slug", "routes/product.tsx"),
    route("login", "routes/account/login.tsx"),
    route("join", "routes/account/join.tsx"),
    route("forgot", "routes/account/forgot.tsx"),
    route("reset", "routes/account/reset.tsx"),
    route("verify", "routes/account/verify.tsx"),
    route("account", "routes/account/account.tsx"),
    route("seller/open", "routes/seller/open.tsx"),
  ]),
  ...prefix("seller", [
    index("routes/seller/today.tsx"),
    route("shop", "routes/seller/shop.tsx"),
    route("example", "routes/seller/example.tsx"),
  ]),
  route("admin", "routes/admin.tsx"),
  route("logout", "routes/account/logout.ts"),
  route("files/:file", "routes/files.ts"),
] satisfies RouteConfig;
