import { useEffect, useRef, useState } from "react";
import type { Product } from "~/lib/catalog";
import poses from "~/lib/poses.json";
import { Thing } from "./thing";

/** The studio's own pose for each model, so picture and model line up. */
const poseFor = (model: string) => (poses as unknown as Record<string, [number, number, number]>)[model.replace(/^.*\/|\.glb$/g, "")] ?? [25, 12, 0];

/**
 * Shows the studio shot straight away, then swaps in a 3D model in the same
 * pose that can be turned. If 3D can't run, the picture simply stays.
 */
export function ModelView({ product, model }: { product: Product; model: string }) {
  const photo = product.photos[0]!;
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    void import("~/lib/studio").then(async ({ openStudio }) => {
      if (cancelled || !box.current) return;
      try {
        const close = await openStudio(box.current, model, poseFor(model), () => setTurned(true));
        if (cancelled) close();
        else {
          stop = close;
          setLive(true);
        }
      } catch {
        // No WebGL, or the model failed to load. The picture is enough.
      }
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [model]);

  return (
    <div
      ref={box} tabIndex={live ? 0 : undefined} role="group"
      aria-label={`${product.name}${live ? ", turn it with the arrow keys or by dragging" : ""}`}
      className={`relative aspect-square w-[min(94vw,86svh)] touch-pan-y select-none lg:w-[min(60vw,92svh)] ${live ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <div className={`absolute inset-0 grid place-items-center ${live ? "opacity-0" : ""}`} style={{ viewTransitionName: "thing" }}>
        <div style={{ width: `${photo.width / 10}%` }}>
          <Thing photo={photo} alt={product.name} eager sizes="90vmin" className="lift h-auto w-full" />
        </div>
      </div>
      <p aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-[3%] text-center font-semibold transition-opacity duration-500 ${live && !turned ? "opacity-100" : "opacity-0"}`}>Drag to turn it</p>
    </div>
  );
}
