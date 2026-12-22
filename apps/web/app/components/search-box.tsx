import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useFetcher, useNavigate } from "react-router";
import { backdrops, type Product } from "~/lib/catalog";
import { Thing } from "./thing";
import { Price } from "./ui";

/** Full-screen search with one very large question. */
export function SearchButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const found = useFetcher<{ q: string; products: Product[]; total: number }>();
  const typed = query.trim();
  const results = typed ? (found.data?.products ?? []).filter((p) => p.photos.length) : [];
  const settled = found.state === "idle" && found.data?.q === typed;
  const load = useRef(found.load);
  load.current = found.load;
  useEffect(() => {
    if (!typed) return;
    const wait = setTimeout(() => void load.current(`/find/suggest?q=${encodeURIComponent(typed)}`), 160);
    return () => clearTimeout(wait);
  }, [typed]);
  const first = results[0];
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };

  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Trigger className={className}>Search</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 overflow-y-auto text-ink transition-colors duration-300" style={{ background: first ? backdrops[first.department] : "#ffffff" }}>
          <div className="wrap flex justify-end py-4">
            <Dialog.Close aria-label="Close search" className="grid size-12 place-items-center rounded-full hover:bg-ink/10"><X /></Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <form
            role="search" className="wrap"
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed) return;
              change(false);
              navigate(`/find?q=${encodeURIComponent(typed)}`);
            }}
          >
            <input
              type="search" autoFocus autoComplete="off" spellCheck={false} aria-label="What are you looking for?" placeholder="What do you need?"
              value={query} onChange={(e) => setQuery(e.target.value)}
              className="tight w-full border-b-4 border-ink bg-transparent pb-3 text-[clamp(2.8rem,10vw,10rem)] outline-none placeholder:text-ink/60 focus-visible:shadow-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </form>
          <p role="status" className="wrap mt-4 min-h-7 text-lg">
            {!typed ? <>Try camera, boots, kursi or second hand. Or <Link to="/find/photo" onClick={() => change(false)} className="font-semibold underline underline-offset-4">search with a photo</Link>.</>
              : results.length > 0 ? <Link to={`/find?q=${encodeURIComponent(typed)}`} onClick={() => change(false)} className="font-semibold underline underline-offset-4">{found.data!.total === 1 ? "See the one match" : `See all ${found.data!.total} matches`}</Link>
              : settled ? `Nothing matches “${typed}”. Try one simple word.` : "Looking"}
          </p>
          <ul className="wrap mt-2 flex flex-wrap items-end gap-x-[4vw] gap-y-10 pb-16">
            {results.map((p, i) => (
              <li key={p.slug} style={{ width: `min(${i === 0 ? 34 : 15}rem, ${i === 0 ? 80 : 40}vw)` }}>
                <Link to={`/p/${p.slug}`} onClick={() => change(false)} className="group block">
                  <Thing photo={p.photos[0]!} small={i > 0} eager sizes="34rem" className="lift mb-4 max-h-[44vh] w-auto max-w-full transition-transform group-hover:-rotate-2" />
                  <span className="block font-semibold group-hover:underline">{p.name}</span>
                  <Price paisa={p.price} />
                </Link>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
