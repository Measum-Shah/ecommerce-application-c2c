import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type { Product } from "~/lib/catalog";
import { makeFlight, project, signLook, type Floating } from "~/lib/flight";
import { Thing, useThingTransition } from "./thing";
import { Price } from "./ui";

/** Screens of scrolling for each unit of depth. */
const PACE = 0.62;

export function Flight({ products }: { products: Product[] }) {
  const flight = useMemo(() => makeFlight(products), [products]);
  const { backdropAt, journey, signs, things, zones } = flight;
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const floating = useRef<(HTMLAnchorElement | null)[]>([]);
  const words = useRef<(HTMLParagraphElement | null)[]>([]);
  const [zone, setZone] = useState(0);

  useEffect(() => {
    const { backdropAt, journey, signs, things, zoneAt } = flight;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const pointer = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };

    const draw = () => {
      frame = 0;
      const box = track.current;
      if (!box || !stage.current) return;
      const travelled = -box.getBoundingClientRect().top;
      if (travelled > box.offsetHeight) return;
      const camera = still ? 0 : Math.min(journey, Math.max(0, travelled / innerHeight / PACE));
      eased.x += (pointer.x - eased.x) * 0.1;
      eased.y += (pointer.y - eased.y) * 0.1;

      stage.current.style.backgroundColor = backdropAt(camera);
      things.forEach((t, i) => {
        const el = floating.current[i];
        if (!el) return;
        const p = project({ x: t.x - eased.x * 0.05, y: t.y - eased.y * 0.05, z: t.z }, camera);
        place(el, p);
        // Labels wait until the headline is out of the way.
        el.style.setProperty("--label", String(p.label * Math.min(1, still ? 0 : camera * 4)));
      });
      signs.forEach((s, i) => {
        const el = words.current[i];
        if (!el) return;
        const p = signLook(s, camera);
        place(el, p);
        el.style.fontStretch = `${p.stretch}%`;
      });
      if (title.current) {
        title.current.style.opacity = String(Math.max(0, 1 - camera / 0.4));
        title.current.style.transform = `scale(${1 + camera * 1.4})`;
      }
      setZone(zoneAt(camera));
      if (Math.abs(pointer.x - eased.x) + Math.abs(pointer.y - eased.y) > 0.004) request();
    };
    const request = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const onMove = (e: PointerEvent) => {
      if (still || e.pointerType === "touch") return;
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
      request();
    };
    draw();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
      removeEventListener("pointermove", onMove);
    };
  }, [flight]);

  /** Moves the page so that depth `z` sits one unit in front of the camera. */
  const flyTo = (z: number, smooth: boolean) => {
    const top = track.current!.offsetTop + Math.max(0, Math.min(journey, z - 1)) * PACE * innerHeight;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top, behavior: smooth && !still ? "smooth" : "instant" });
  };

  return (
    <section ref={track} aria-label="Fly through everything" className="relative motion-reduce:!h-svh" style={{ height: `${(journey * PACE + 1) * 100}svh` }}>
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden text-ink" style={{ backgroundColor: backdropAt(0) }}>
        <h1 ref={title} className="wide absolute inset-x-0 bottom-[6.5rem] origin-[50%_20%] px-[clamp(1rem,3.2vw,3.5rem)] text-[min(12.2vw,24svh)] md:text-[min(10.2vw,24svh)] md:bottom-20">
          <span className="block">Anything</span> <span className="block">from anyone</span>
        </h1>
        {signs.map((s, i) => {
          const p = signLook(s, 0);
          return (
            <p key={s.department} ref={(el) => { words.current[i] = el; }} aria-hidden="true" className="pointer-events-none absolute whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.05em] will-change-transform" style={{ ...look(p), fontStretch: `${p.stretch}%`, fontSize: `min(19vw, ${100 / s.department.length}vw)` }}>
              {s.department}
            </p>
          );
        })}
        <ul>
          {things.map((t, i) => (
            <FloatingThing key={t.product.slug} thing={t} eager={i < 4} register={(el) => { floating.current[i] = el; }} onFocus={() => flyTo(t.z, false)} />
          ))}
        </ul>
        <nav aria-label="Departments" className="no-scrollbar absolute inset-x-0 bottom-0 z-[1001] flex items-center gap-1 overflow-x-auto px-[clamp(0.5rem,2.4vw,2.7rem)] py-4">
          {zones.map((z, i) => (
            <button key={z.department} type="button" onClick={() => flyTo(z.start + (i ? 0.5 : 0), true)} aria-current={i === zone || undefined}
              className={`min-h-11 shrink-0 rounded-full px-4 font-semibold transition-colors ${i === zone ? "bg-ink text-white" : "hover:bg-ink/10"}`}>
              {z.department}
            </button>
          ))}
          <a href="#index" className="ml-auto flex min-h-11 shrink-0 items-center px-3 font-semibold underline underline-offset-4">Skip to the full list</a>
        </nav>
      </div>
    </section>
  );
}

type Placed = { left: number; top: number; scale: number; opacity: number; order: number };

const look = (p: Placed) => ({
  left: `${p.left}%`, top: `${p.top}%`, opacity: p.opacity, zIndex: p.order,
  visibility: p.opacity > 0.01 ? ("visible" as const) : ("hidden" as const),
  transform: `translate(-50%, -50%) scale(${p.scale})`,
});

function place(el: HTMLElement, p: Placed) {
  // Compositor-only moves: the element stays put and its transform does the work.
  const { left, top, ...rest } = look(p);
  el.style.left = left;
  el.style.top = top;
  el.style.opacity = String(rest.opacity);
  el.style.zIndex = String(rest.zIndex);
  // Far things stay focusable, so keyboard users can reach them.
  el.style.pointerEvents = p.opacity > 0.4 ? "auto" : "none";
  if (el.tagName === "P") el.style.visibility = rest.visibility;
  el.style.transform = rest.transform;
}

function FloatingThing({ thing, eager, register, onFocus }: { thing: Floating; eager: boolean; register: (el: HTMLAnchorElement | null) => void; onFocus: () => void }) {
  const { product, size } = thing;
  const transition = useThingTransition(product.slug);
  const p = project(thing, 0);
  return (
    <li>
      <Link
        ref={register} to={`/p/${product.slug}`} viewTransition onFocus={(e) => e.currentTarget.matches(":focus-visible") && onFocus()}
        className="group absolute block will-change-transform" style={{ ...look(p), visibility: undefined, width: `${size * 100}vmin`, ["--label" as string]: 0 }}
      >
        <span className="block aspect-square" style={transition}>
          <Thing photo={product.photos[0]!} eager={eager} sizes="80vmin" className="lift size-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.05] group-hover:-rotate-3" />
        </span>
        <span className="absolute left-1/2 top-full block w-max -translate-x-1/2 text-center text-lg leading-tight" style={{ opacity: "var(--label)" }}>
          <span className="block max-w-[18rem] truncate font-semibold group-hover:underline">{product.name}</span>
          <Price paisa={product.price} />
        </span>
      </Link>
    </li>
  );
}
