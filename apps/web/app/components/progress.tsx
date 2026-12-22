import { atTime, statusWords, type Part, type PartStatus } from "~/lib/orders";

const steps: PartStatus[] = ["placed", "packed", "shipped", "delivered"];

/** Where a parcel is. The step it has reached is stretched wide, the rest stay narrow. */
export function Progress({ part }: { part: Part }) {
  if (["unpaid", "cancelled", "refused"].includes(part.status)) {
    const last = part.history.at(-1);
    return <p><span className="tight text-[clamp(2rem,4vw,3.6rem)]">{statusWords[part.status]}</span>{last?.note && <span className="mt-1 block text-lg text-muted">{last.note}</span>}</p>;
  }
  const at = steps.indexOf(part.status);
  return (
    <ol className="flex flex-wrap items-end gap-x-[0.9em] gap-y-3 text-[clamp(1.5rem,3vw,2.9rem)]">
      {steps.map((s, i) => {
        const done = part.history.find((h) => h.status === s);
        return (
          <li key={s} aria-current={i === at ? "step" : undefined} className={i > at ? "opacity-35" : ""}>
            <span className={`tight block ${i === at ? "!font-extrabold ![font-stretch:125%]" : ""}`}>{statusWords[s]}</span>
            <span className="mt-1.5 block font-sans text-sm text-muted">{done ? atTime(done.at) : <>&nbsp;</>}</span>
          </li>
        );
      })}
    </ol>
  );
}
