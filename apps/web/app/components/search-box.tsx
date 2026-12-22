import { Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { searchProducts } from "~/lib/catalog";
import { ItemArt } from "./item-art";
import { Price } from "./ui";

export function SearchBox({ className = "" }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const navigate = useNavigate();
  const id = useId();
  const results = searchProducts(query);
  const show = open && query.trim().length > 0;
  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <form
      ref={box}
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!results[0]) return;
        navigate(`/p/${results[0].slug}`);
        close();
      }}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <label htmlFor={id} className="sr-only">Search products</label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-3.5 size-5 text-muted" />
      <input
        id={id}
        type="search"
        autoComplete="off"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search phones, lamps, kitaben..."
        className="h-12 w-full rounded-[3px] border border-line bg-surface pl-12 pr-4 placeholder:text-muted"
      />
      <p role="status" className="sr-only">{show ? `${results.length} products found` : ""}</p>
      {show && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 border border-line bg-surface p-2 shadow-[0_18px_40px_-18px_#17173a99]">
          {results.length ? (
            <ul>
              {results.map((p) => (
                <li key={p.slug}>
                  <Link to={`/p/${p.slug}`} onClick={close} className="flex items-center gap-4 rounded-[3px] px-2 py-1.5 hover:bg-page">
                    <ItemArt shape={p.shape} finish={p.colours[0]!} className="size-12 shrink-0" />
                    <span className="flex-1 font-medium">{p.name}</span>
                    <Price paisa={p.price} className="text-sm" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-3">Nothing matches “{query.trim()}”. Try one word, such as lamp or joota.</p>
          )}
        </div>
      )}
    </form>
  );
}
