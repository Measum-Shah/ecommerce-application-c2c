import * as Dialog from "@radix-ui/react-dialog";
import { Minus, Plus, X } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toParcels, totals, type CartItem } from "~/lib/cart";
import { backdrops } from "~/lib/catalog";
import { changeQuantity, refreshCart, useCart } from "~/lib/store";
import { Thing } from "./thing";
import { Button, buttonClass, Price } from "./ui";

const OpenParcels = createContext<() => void>(() => {});
export const useOpenParcels = () => useContext(OpenParcels);

export function ParcelsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const parcels = toParcels(useCart());
  const sum = totals(parcels);
  const [news, setNews] = useState<string[]>([]);
  const close = () => setOpen(false);
  useEffect(() => {
    if (open) void refreshCart().then(setNews);
  }, [open]);

  return (
    <OpenParcels value={() => setOpen(true)}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Content aria-describedby={undefined} className="panel fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-page">
            <header className="flex items-start justify-between gap-4 px-6 pb-5 pt-6">
              <Dialog.Title className="wide text-4xl">
                {parcels.length === 0 ? "Nothing yet" : parcels.length === 1 ? "One parcel" : `${parcels.length} parcels`}
              </Dialog.Title>
              <Dialog.Close aria-label="Close cart" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-quiet"><X /></Dialog.Close>
            </header>

            {parcels.length === 0 ? (
              <div className="px-6">
                {news.map((n) => <p key={n} className="mb-3">{n}</p>)}
                <p>Add something you like and it will wait for you here.</p>
                <Button className="mt-6" onClick={close}>Keep looking</Button>
              </div>
            ) : (
              <>
                {news.length > 0 && <ul role="status" className="mx-6 mb-4 rounded-2xl bg-quiet px-5 py-3">{news.map((n) => <li key={n}>{n}</li>)}</ul>}
                <div className="flex-1 space-y-9 overflow-y-auto px-6 pb-8">
                  {parcels.length > 1 && <p className="text-muted">Each seller sends their own parcel, so they can arrive on different days.</p>}
                  {parcels.map(({ seller, lines }) => (
                    <section key={seller.id} aria-label={`Parcel from ${seller.name}`}>
                      <h3 className="flex justify-between gap-4 border-b-2 border-text pb-2">
                        <span><span className="font-semibold">{seller.name}</span> <span className="text-muted">from {seller.city}</span></span>
                        <span className="text-muted">delivery <Price paisa={seller.delivery} /></span>
                      </h3>
                      <ul>{lines.map((line) => <Line key={line.optionId} line={line} onOpen={close} />)}</ul>
                    </section>
                  ))}
                </div>
                <footer className="border-t border-line px-6 py-5">
                  <p className="flex items-baseline justify-between text-2xl font-semibold">Total <Price paisa={sum.total} /></p>
                  <Link to="/checkout" onClick={close} className={buttonClass("solid", "mt-4 w-full text-lg")}>Check out</Link>
                </footer>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </OpenParcels>
  );
}

function Line({ line, onOpen }: { line: CartItem; onOpen: () => void }) {
  const { qty } = line;
  const step = "grid size-10 place-items-center rounded-full hover:bg-quiet disabled:opacity-35";
  return (
    <li className="flex items-center gap-5 py-4">
      <span className="block size-28 shrink-0 rounded-full p-4" style={{ background: backdrops[line.department] }}>
        {line.photo && <Thing photo={line.photo} small className="size-full object-contain" />}
      </span>
      <div className="min-w-0 flex-1">
        <Link to={`/p/${line.slug}`} onClick={onOpen} className="text-lg font-semibold underline-offset-4 hover:underline">{line.name}</Link>
        {line.option && <p className="text-muted">{line.option}</p>}
        <div className="mt-1 flex items-center justify-between gap-3">
          <div className="-ml-2.5 flex items-center">
            <button type="button" className={step} onClick={() => changeQuantity(line, qty - 1)} aria-label={qty === 1 ? `Remove ${line.name}` : `One fewer ${line.name}`}>
              {qty === 1 ? <X className="size-4" /> : <Minus className="size-4" />}
            </button>
            <span className="figures w-6 text-center font-semibold" aria-label={`Quantity ${qty}`}>{qty}</span>
            <button type="button" className={step} disabled={qty >= line.stock} onClick={() => changeQuantity(line, qty + 1)} aria-label={`One more ${line.name}`}><Plus className="size-4" /></button>
          </div>
          <Price paisa={line.price * qty} className="font-semibold" />
        </div>
      </div>
    </li>
  );
}

export function CartButton({ className }: { className: string }) {
  const open = useOpenParcels();
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  return (
    <button type="button" onClick={open} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`} className={className}>
      Cart{count > 0 && <span className="figures ml-1.5 inline-grid h-6 min-w-6 place-items-center rounded-full bg-[#2b50ff] px-1.5 text-sm text-white">{count}</span>}
    </button>
  );
}
