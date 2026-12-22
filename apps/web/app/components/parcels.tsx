import * as Dialog from "@radix-ui/react-dialog";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toParcels, totals, type CartLine } from "~/lib/cart";
import { finishes } from "~/lib/finishes";
import { changeQuantity, useCart } from "~/lib/store";
import { Pattern } from "./pattern";
import { ItemArt } from "./item-art";
import { Button, Price } from "./ui";

const OpenParcels = createContext<() => void>(() => {});
export const useOpenParcels = () => useContext(OpenParcels);

export function ParcelsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const parcels = toParcels(useCart());
  const sum = totals(parcels);
  const close = () => setOpen(false);

  return (
    <OpenParcels value={() => setOpen(true)}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-[#0b0b22]/60" />
          <Dialog.Content aria-describedby={undefined} className="panel fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-page">
            <header className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
              <Dialog.Title className="title text-2xl">
                {parcels.length === 0 ? "Your cart is empty" : parcels.length === 1 ? "One parcel" : `${parcels.length} parcels`}
              </Dialog.Title>
              <Dialog.Close aria-label="Close cart" className="grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-sunken">
                <X />
              </Dialog.Close>
            </header>

            {parcels.length === 0 ? (
              <div className="px-6">
                <p>Add something you like and it will wait for you here.</p>
                <Button className="mt-6" onClick={close}>Keep browsing</Button>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-6">
                  {parcels.length > 1 && (
                    <p className="text-muted">Each shop sends its own parcel, so they can arrive on different days.</p>
                  )}
                  {parcels.map(({ seller, lines }) => (
                    <section key={seller.id} aria-label={`Parcel from ${seller.name}`} className="bg-surface">
                      <div className="h-5 overflow-hidden"><Pattern finish={seller.cloth} scale={0.5} /></div>
                      <h3 className="px-4 pt-4 font-semibold">
                        {seller.name} <span className="font-normal text-muted">from {seller.city}</span>
                      </h3>
                      <ul className="divide-y divide-line px-4">
                        {lines.map((line) => (
                          <Line key={line.slug + line.colour + line.size} line={line} onOpen={close} />
                        ))}
                      </ul>
                      <p className="flex justify-between border-t border-dashed border-line px-4 py-3 text-[0.95rem]">
                        Delivery <Price paisa={seller.delivery} />
                      </p>
                    </section>
                  ))}
                </div>
                <footer className="border-t border-line bg-surface px-6 py-5">
                  <p className="flex items-baseline justify-between text-lg font-semibold">
                    Total <Price paisa={sum.total} className="text-xl" />
                  </p>
                  <Button disabled className="mt-4 w-full">Checkout</Button>
                  <p className="mt-2 text-sm text-muted">Checkout is built in phase 4. Your cart is saved on this device.</p>
                </footer>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </OpenParcels>
  );
}

function Line({ line, onOpen }: { line: CartLine; onOpen: () => void }) {
  const { product, qty } = line;
  const step = "grid size-10 place-items-center hover:bg-page disabled:opacity-35";
  return (
    <li className="flex gap-4 py-4">
      <ItemArt shape={product.shape} finish={line.colour} className="h-24 w-20 shrink-0" />
      <div className="min-w-0 flex-1">
        <Link to={`/p/${product.slug}`} onClick={onOpen} className="font-semibold underline-offset-4 hover:underline">{product.name}</Link>
        <p className="text-[0.95rem] text-muted">{finishes[line.colour].name}, {line.size === "One size" ? "one size" : `size ${line.size}`}</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex items-center border border-line">
            <button type="button" className={step} onClick={() => changeQuantity(line, qty - 1)} aria-label={qty === 1 ? `Remove ${product.name}` : `One fewer ${product.name}`}>
              {qty === 1 ? <X className="size-4" /> : <Minus className="size-4" />}
            </button>
            <span className="figures w-8 text-center text-sm" aria-label={`Quantity ${qty}`}>{qty}</span>
            <button type="button" className={step} disabled={qty >= line.stock} onClick={() => changeQuantity(line, qty + 1)} aria-label={`One more ${product.name}`}>
              <Plus className="size-4" />
            </button>
          </div>
          <Price paisa={product.price * qty} className="text-[0.95rem] font-medium" />
        </div>
      </div>
    </li>
  );
}

export function CartButton() {
  const open = useOpenParcels();
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  return (
    <button type="button" onClick={open} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`} className="relative grid size-11 place-items-center rounded-[3px] hover:bg-sunken">
      <ShoppingBag className="size-5" />
      {count > 0 && <span className="figures absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-action px-1 text-[0.7rem] text-white">{count}</span>}
    </button>
  );
}
