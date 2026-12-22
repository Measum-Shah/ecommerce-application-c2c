import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useFetcher } from "react-router";
import type { Problem } from "~/lib/api.server";
import type { Task } from "~/lib/seller";
import { Button, Price } from "./ui";

export type TaskResult = { ok: true; said: string } | { ok: false; error: Problem };
export const input = "w-full rounded-2xl border-2 border-line bg-page px-4 py-2.5";

/** One job in the seller's queue. `onDone` receives the words shown afterwards. */
export function TaskRow({ task, open, onToggle, onDone }: { task: Task; open: boolean; onToggle: () => void; onDone: (result: string) => void }) {
  const id = useId();
  const fetcher = useFetcher<TaskResult>();
  const { data } = fetcher;
  useEffect(() => { if (data?.ok) onDone(data.said); }, [data]);

  const order = "order" in task ? task.order : "";
  const title = {
    pack: `Pack order ${order}`, ship: `Hand over order ${order}`, inspect: `Check what came back, ${order}`, return: `Return asked for order ${order}`, receive: `Waiting for a return, ${order}`,
    question: "A buyer has a question", stock: "Running low",
  }[task.kind];
  const items = "items" in task ? task.items : [];
  const count = items.reduce((n, i) => n + i.qty, 0);
  const small = "small" in task ? task.small : items[0]?.small;
  const detail = "items" in task ? `${count} ${count === 1 ? "item" : "items"} to ${task.city}` : task.kind === "stock" ? `${task.title}${task.option ? `, ${task.option}` : ""}, ${task.left} left` : task.title;

  return (
    <li>
      <h2>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="group flex w-full items-center gap-4 py-4 text-left">
          <span className="grid size-16 shrink-0 place-items-center md:size-20">{small && <img src={small} alt="" className="max-h-full w-auto object-contain" />}</span>
          <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="min-w-0">
              <span className={`tight row-name block text-[clamp(1.8rem,3vw,3rem)] group-hover:[font-stretch:84%] ${open ? "!font-extrabold ![font-stretch:112%]" : ""}`}>{title}</span>
              <span className="mt-1 block text-muted">{detail}</span>
            </span>
            <span className={`sm:shrink-0 sm:text-right ${task.late ? "font-semibold text-link" : "text-muted"}`}>{task.due}</span>
          </span>
        </button>
      </h2>
      <div id={id} hidden={!open} className="pb-8 md:pl-24">
        <fetcher.Form method="post" action="/seller?index" inert={fetcher.state !== "idle"} className={fetcher.state !== "idle" ? "opacity-60" : ""}>
          <input type="hidden" name="kind" value={task.kind} />
          {data && !data.ok && <p role="alert" className="mb-4 rounded-2xl bg-ink px-5 py-3 font-semibold text-white">{Object.values(data.error.fields ?? {})[0] ?? data.error.message}</p>}
          <Work task={task} />
        </fetcher.Form>
      </div>
    </li>
  );
}

function Work({ task }: { task: Task }): ReactNode {
  const [picked, setPicked] = useState<string[]>([]);
  const [saying, setSaying] = useState(false);
  const id = useId();
  const tick = (key: string) => () => setPicked((p) => (p.includes(key) ? p.filter((n) => n !== key) : [...p, key]));

  switch (task.kind) {
    case "pack":
    case "inspect": {
      const packing = task.kind === "pack";
      return (
        <>
          <input type="hidden" name="id" value={task.partId} /><input type="hidden" name="order" value={task.order} />
          {!packing && <p className="mb-2 text-lg">Tick anything that came back damaged. The rest goes back on sale.</p>}
          <ul className="space-y-1">
            {task.items.map((item) => (
              <li key={item.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg">
                  <input type="checkbox" name={packing ? undefined : "damaged"} value={item.id} checked={picked.includes(item.id)} onChange={tick(item.id)} className="size-5 accent-accent" />
                  <span className={packing && picked.includes(item.id) ? "text-muted line-through" : ""}>{item.qty} × {[item.title, item.option].filter(Boolean).join(", ")}</span>
                </label>
              </li>
            ))}
          </ul>
          {packing ? (
            <>
              <p className="mt-2 text-muted">{task.pay}</p>
              <div className="mt-4 flex flex-wrap items-center gap-5"><Button type="submit" disabled={picked.length !== task.items.length}>Mark as packed</Button><Link to={`/seller/orders/${task.partId}`} className="font-semibold underline underline-offset-4">Address and details</Link></div>
              {picked.length !== task.items.length && <p className="mt-2 text-muted">Tick each item as it goes in the parcel.</p>}
            </>
          ) : <Button type="submit" className="mt-4">Put it away</Button>}
        </>
      );
    }
    case "ship":
      return (
        <>
          <input type="hidden" name="id" value={task.partId} /><input type="hidden" name="order" value={task.order} />
          <p className="mb-4 text-muted">{task.pay}</p>
          <div className="flex max-w-xl flex-wrap gap-4">
            <label className="flex-1 basis-48 font-semibold">Courier<input name="courier" list="couriers" required maxLength={40} className={`${input} mt-1 font-normal`} /></label>
            <label className="flex-1 basis-48 font-semibold">Tracking number<input name="tracking" maxLength={60} className={`${input} mt-1 font-normal`} /></label>
          </div>
          <datalist id="couriers">{["TCS", "Leopards", "M&P", "Trax", "Pakistan Post", "My own rider"].map((c) => <option key={c} value={c} />)}</datalist>
          <div className="mt-4 flex flex-wrap items-center gap-5"><Button type="submit">It's on its way</Button><Link to={`/seller/orders/${task.partId}`} className="font-semibold underline underline-offset-4">Address and details</Link></div>
        </>
      );
    case "return":
      return (
        <>
          <input type="hidden" name="id" value={task.returnId} />
          <p className="text-lg">“{task.reason}”</p>
          <p className="mt-2 text-muted">{task.qty} to return. {task.payment === "cash" ? "You give back" : "The buyer gets back"} <Price paisa={task.refund} className="font-semibold text-text" /> once it arrives.</p>
          {saying && <label className="mt-4 block max-w-xl font-semibold">Why not? The buyer will read this<textarea name="answer" required rows={2} maxLength={300} className={`${input} mt-1 font-normal`} /></label>}
          <div className="mt-4 flex flex-wrap gap-3">
            {saying ? <Button type="submit" name="accept" value="no">Decline return</Button> : <><Button type="submit" name="accept" value="yes">Accept return</Button><Button tone="line" onClick={() => setSaying(true)}>Decline</Button></>}
          </div>
        </>
      );
    case "receive":
      return (
        <>
          <input type="hidden" name="id" value={task.returnId} />
          <p className="text-lg">When it's back with you, say how it is. {task.payment === "cash" ? "Then pay the buyer back" : "Then the buyer is refunded"} <Price paisa={task.refund} className="font-semibold" />.</p>
          <div className="mt-4 flex flex-wrap gap-3"><Button type="submit" name="damaged" value="no">Back, and fit to sell</Button><Button type="submit" tone="line" name="damaged" value="yes">Back, but damaged</Button></div>
        </>
      );
    case "question":
      return (
        <>
          <input type="hidden" name="id" value={task.questionId} />
          <p className="text-lg">“{task.text}”</p>
          <label htmlFor={id} className="mt-4 block font-semibold">Your answer, for everyone to read</label>
          <textarea id={id} name="answer" required rows={3} maxLength={600} className={`${input} mt-1`} />
          <Button type="submit" className="mt-3">Publish answer</Button>
        </>
      );
    case "stock":
      return (
        <>
          <input type="hidden" name="id" value={task.productId} /><input type="hidden" name="variant" value={task.variantId} />
          <p>You sell about {task.perWeek} of these a week.{task.suggest ? ` Ordering ${task.suggest} should last a month.` : ""}</p>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <label className="font-semibold">Pieces to add<input name="units" type="number" inputMode="numeric" min={1} max={99999} required defaultValue={task.suggest} className={`${input} figures mt-1 block !w-36 font-normal`} /></label>
            <label className="font-semibold">Paid for each, in Rs<input name="cost" inputMode="decimal" className={`${input} figures mt-1 block !w-44 font-normal`} /></label>
            <Button type="submit">Add stock</Button>
          </div>
        </>
      );
  }
}
