import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useNavigate, Link } from "react-router";
import type { Product } from "~/lib/catalog";
import { Thing } from "./thing";
import { Button, Price } from "./ui";

/** left %, top %, width in vmin, turn in degrees */
const spots: [number, number, number, number][] = [
  [15, 70, 34, -8], [38, 50, 54, 5], [73, 68, 48, 4], [90, 38, 25, 18], [62, 38, 30, -10], [28, 85, 22, 0], [51, 80, 44, -6], [84, 86, 33, 9], [11, 38, 34, -14],
];

/** A table of second-hand things. Push them around to see what is underneath. */
export function Rummage({ products }: { products: Product[] }) {
  const used = products.filter((p) => p.condition === "Used" && p.photos.length).slice(0, 9);
  const [moved, setMoved] = useState<Record<string, { x: number; y: number; top: number }>>({});
  const drag = useRef<{ slug: string; x: number; y: number; far: boolean } | null>(null);
  const top = useRef(10);
  const navigate = useNavigate();

  const start = (slug: string) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { slug, x: e.clientX, y: e.clientY, far: false };
    top.current += 1;
    const order = top.current;
    setMoved((m) => ({ ...m, [slug]: { x: m[slug]?.x ?? 0, y: m[slug]?.y ?? 0, top: order } }));
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.far && Math.hypot(dx, dy) < 6) return;
    d.far = true;
    d.x = e.clientX;
    d.y = e.clientY;
    setMoved((m) => ({ ...m, [d.slug]: { ...m[d.slug]!, x: m[d.slug]!.x + dx, y: m[d.slug]!.y + dy } }));
  };
  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.far) navigate(`/p/${d.slug}`, { viewTransition: true });
  };

  if (used.length < 3) return null;
  return (
    <section aria-labelledby="rummage" className="relative h-[max(46rem,105svh)] touch-pan-y select-none overflow-hidden bg-[#e4e6ec] text-ink">
      <div className="wrap pointer-events-none relative pt-14">
        <h2 id="rummage" className="wide text-[7.6vw]">Have a rummage</h2>
      </div>
      <ul aria-label="Used products">
        {used.map((p, i) => {
          const [left, y, width, turn] = spots[i]!;
          const m = moved[p.slug];
          return (
            <li key={p.slug} className="absolute" style={{ left: `${left}%`, top: `${y}%`, zIndex: m?.top ?? i, transform: `translate(-50%, -50%) translate(${m?.x ?? 0}px, ${m?.y ?? 0}px)` }}>
              <Link
                to={`/p/${p.slug}`} draggable={false} onClick={(e) => e.detail > 0 && e.preventDefault()}
                onPointerDown={start(p.slug)} onPointerMove={move} onPointerUp={end} onPointerCancel={() => { drag.current = null; }}
                className="group relative block cursor-grab active:cursor-grabbing" style={{ width: `${width}vmin` }}
              >
                <Thing photo={p.photos[0]!} sizes="45vmin" className="table-shadow h-auto w-full transition-transform duration-300 group-active:scale-105" />
                <span className="absolute bottom-[8%] right-[2%] block rounded-full bg-[#ffd21f] px-3 py-1.5 text-center text-[0.95rem] font-semibold leading-tight" style={{ rotate: `${turn}deg` }}>
                  <span className="sr-only">{p.name}, </span><Price paisa={p.price} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {Object.keys(moved).length > 0 && (
        <Button tone="ink" onClick={() => setMoved({})} className="absolute bottom-6 left-1/2 z-[999] -translate-x-1/2">Tidy the table</Button>
      )}
    </section>
  );
}
