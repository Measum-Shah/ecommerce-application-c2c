import { useId, useState, type ReactNode } from "react";
import { describe } from "~/lib/cart";
import { backdrops, getProduct } from "~/lib/catalog";
import { formatPrice } from "~/lib/money";
import type { Task } from "~/lib/seller-day";
import { Thing } from "./thing";
import { Button } from "./ui";

const field = "w-full rounded-2xl border-2 border-line bg-page px-4 py-2.5";

/** One job in the seller's queue. `onDone` receives the words shown afterwards. */
export function TaskRow({ task, open, onToggle, onDone }: { task: Task; open: boolean; onToggle: () => void; onDone: (result: string) => void }) {
  const id = useId();
  const lead = task.kind === "pack" ? task.items[0]! : task;
  const product = getProduct(lead.slug)!;
  const title = {
    pack: () => `Pack order ${(task as { order: string }).order}`,
    return: () => `Return asked for order ${(task as { order: string }).order}`,
    question: () => "A buyer has a question",
    stock: () => "Running low",
  }[task.kind]();
  const count = task.kind === "pack" ? task.items.reduce((n, i) => n + i.qty, 0) : 0;
  const detail =
    task.kind === "pack" ? `${count} ${count === 1 ? "item" : "items"} to ${task.city}`
    : task.kind === "stock" ? `${product.name}, ${task.left} left`
    : product.name;

  return (
    <li>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex w-full items-center gap-4 group py-4 text-left">
          <span className="block size-20 shrink-0 overflow-hidden rounded-full p-3 md:size-24" style={{ background: backdrops[product.department] }}><Thing slug={product.slug} small className="size-full object-contain" /></span>
          <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <span>
            <span className={`tight row-name block text-[clamp(1.9rem,3.4vw,3.4rem)] group-hover:[font-stretch:84%] ${open ? "!font-extrabold ![font-stretch:112%]" : ""}`}>{title}</span>
            <span className="block text-muted">{detail}</span>
          </span>
          <span className={`text-[0.95rem] sm:shrink-0 sm:text-right ${task.late ? "font-semibold text-link" : "text-muted"}`}>{task.due}</span>
          </span>
        </button>
      </h3>
      <div id={id} hidden={!open} className="pb-8 md:pl-28">
        <Work task={task} onDone={onDone} />
      </div>
    </li>
  );
}

function Work({ task, onDone }: { task: Task; onDone: (result: string) => void }): ReactNode {
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const id = useId();

  switch (task.kind) {
    case "pack": {
      const ready = picked.length === task.items.length;
      return (
        <>
          <ul className="space-y-1">
            {task.items.map((item, i) => (
              <li key={item.slug + item.option}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={picked.includes(i)} onChange={() => setPicked((p) => (p.includes(i) ? p.filter((n) => n !== i) : [...p, i]))} className="size-5 accent-[#2b50ff]" />
                  <span className={picked.includes(i) ? "text-muted line-through" : ""}>
                    {item.qty} × {[getProduct(item.slug)!.name, describe(item)].filter(Boolean).join(", ")}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">{task.pay}</p>
          <Button className="mt-4" disabled={!ready} onClick={() => onDone(`Order ${task.order} packed`)}>Mark as packed</Button>
          {!ready && <p className="mt-2 text-sm text-muted">Tick each item as it goes in the parcel.</p>}
        </>
      );
    }
    case "return":
      return (
        <>
          <p>Reason: {task.reason}. Refund if accepted: <span className="figures text-[0.95rem]">{formatPrice(task.refund)}</span>.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => onDone(`Return accepted for order ${task.order}`)}>Accept return</Button>
            <Button tone="line" onClick={() => onDone(`Return declined for order ${task.order}`)}>Decline return</Button>
          </div>
        </>
      );
    case "question":
      return (
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onDone("Reply sent"); }}>
          <p className="text-lg">“{task.text}”</p>
          <label htmlFor={id} className="mt-4 block font-semibold">Your reply</label>
          <textarea id={id} required rows={3} value={text} onChange={(e) => setText(e.target.value)} className={`${field} mt-1`} />
          <Button type="submit" className="mt-3">Send reply</Button>
        </form>
      );
    case "stock": {
      const units = Number(text);
      return (
        <form onSubmit={(e) => { e.preventDefault(); onDone(`${units} added, ${task.left + units} now in stock`); }}>
          <p>You sell about {task.soldPerWeek} of these a week.</p>
          <label htmlFor={id} className="mt-4 block font-semibold">Pieces to add</label>
          <div className="mt-1 flex gap-3">
            <input id={id} type="number" inputMode="numeric" min={1} max={9999} step={1} required value={text} onChange={(e) => setText(e.target.value)} className={`${field} figures max-w-32`} />
            <Button type="submit">Add stock</Button>
          </div>
        </form>
      );
    }
  }
}
