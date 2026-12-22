import { useId, useState, type ReactNode } from "react";
import { getProduct } from "~/lib/catalog";
import { finishes } from "~/lib/finishes";
import { formatPrice } from "~/lib/money";
import type { Task } from "~/lib/seller-day";
import { ItemArt } from "./item-art";
import { Button } from "./ui";

const field = "w-full rounded-[3px] border border-muted bg-surface px-3 py-2.5";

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
    : task.kind === "stock" ? `${product.name}, size ${task.size}, ${task.left} left`
    : product.name;

  return (
    <li className={open ? "bg-surface" : ""}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex w-full items-center gap-4 px-3 py-4 text-left hover:bg-surface md:px-5">
          <ItemArt shape={product.shape} finish={lead.colour} className="size-14 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <span>
            <span className="block text-lg font-semibold leading-snug">{title}</span>
            <span className="block text-muted">{detail}</span>
          </span>
          <span className={`text-[0.95rem] sm:max-w-[9.5rem] sm:text-right ${task.late ? "font-semibold text-link" : "text-muted"}`}>{task.due}</span>
          </span>
        </button>
      </h3>
      <div id={id} hidden={!open} className="px-3 pb-6 md:pl-[5.75rem] md:pr-5">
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
              <li key={item.slug + item.size}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={picked.includes(i)} onChange={() => setPicked((p) => (p.includes(i) ? p.filter((n) => n !== i) : [...p, i]))} className="size-5 accent-[var(--action)]" />
                  <span className={picked.includes(i) ? "text-muted line-through" : ""}>
                    {item.qty} × {getProduct(item.slug)!.name}, {finishes[item.colour].name}, {item.size === "One size" ? "one size" : `size ${item.size}`}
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
            <Button tone="quiet" onClick={() => onDone(`Return declined for order ${task.order}`)}>Decline return</Button>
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
