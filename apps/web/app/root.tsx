import type { ReactNode } from "react";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import type { Route } from "./+types/root";
import { themeScript } from "./components/theme-toggle";
import { buttonClass } from "./components/ui";
import "./app.css";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const down = isRouteErrorResponse(error) && error.status === 503;
  return (
    <main className="wrap grid min-h-screen content-center justify-items-start gap-5">
      <h1 className="wide text-5xl md:text-8xl">{missing ? "This page isn't here" : down ? "Back in a minute" : "This page didn't load"}</h1>
      <p>{missing ? "The product may have been removed, or the link is wrong." : down ? "Our server isn't answering right now. Your account and cart are safe." : "Reload the page to try again."}</p>
      <Link to="/" className={buttonClass()}>Go to the shop</Link>
    </main>
  );
}
