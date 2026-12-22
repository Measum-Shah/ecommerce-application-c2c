import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode } from "react";
import { useNavigation } from "react-router";
import type { Problem } from "~/lib/api.server";
import { studio, type StudioShot } from "~/lib/catalog";
import { Thing } from "./thing";
import { Button } from "./ui";

export type FormResult = { error?: Problem; values?: Record<string, string> } | undefined;

type FieldProps = { label: string; name: string; result?: FormResult; hint?: string; big?: boolean; area?: boolean } & InputHTMLAttributes<HTMLInputElement>;

export function Field({ label, name, result, hint, big, area, defaultValue, value, ...props }: FieldProps) {
  const id = useId();
  const error = result?.error?.fields?.[name];
  const shared = {
    id, name, ...(value === undefined ? { defaultValue: result?.values?.[name] ?? defaultValue } : { value }), "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-note` : undefined,
    className: `mt-1 block w-full border-b-[3px] border-current bg-transparent pb-2 pt-1 outline-none transition-colors placeholder:text-current placeholder:opacity-50 focus-visible:border-accent focus-visible:shadow-none focus-visible:outline-none ${big ? "tight text-[clamp(2.4rem,5vw,4.2rem)]" : "text-2xl"}`,
  };
  return (
    <div>
      <label htmlFor={id} className="font-semibold">{label}</label>
      {area ? <textarea {...shared} rows={3} maxLength={props.maxLength} required={props.required} placeholder={props.placeholder} onChange={props.onChange as never} autoComplete={props.autoComplete} minLength={props.minLength} /> : <input {...shared} {...props} />}
      {(error || hint) && <p id={`${id}-note`} className={`mt-1.5 ${error ? "font-semibold" : "opacity-75"}`}>{error ? <><span aria-hidden="true">✕ </span>{error}</> : hint}</p>}
    </div>
  );
}

/** The message for the form as a whole. Moves focus to the first field that needs fixing. */
export function FormNote({ result }: { result: FormResult }) {
  const box = useRef<HTMLParagraphElement>(null);
  const error = result?.error;
  useEffect(() => {
    if (!error) return;
    const form = box.current?.closest("form");
    (form?.querySelector<HTMLElement>("[aria-invalid]") ?? box.current)?.focus();
  }, [error]);
  return error ? <p ref={box} role="alert" tabIndex={-1} className="rounded-2xl bg-ink px-5 py-3.5 font-semibold text-white outline-none">{error.message}</p> : null;
}

export function Submit({ children, tone = "ink", value }: { children: ReactNode; tone?: "ink" | "line" | "solid"; value?: string }) {
  const { state, formData } = useNavigation();
  const mine = state !== "idle" && (value === undefined || formData?.get("do") === value);
  return <Button type="submit" tone={tone} name={value ? "do" : undefined} value={value} aria-disabled={mine || undefined} className={`text-lg ${mine ? "opacity-60" : ""}`}>{mine ? "One moment" : children}</Button>;
}

/** One coloured room, one object, one job. Dark green unless another colour is given. Used for joining, logging in and similar steps. */
export function Room({ colour, thing, title, children }: { colour?: string; thing: StudioShot; title: string; children: ReactNode }) {
  return (
    <div className={`relative min-h-svh overflow-hidden ${colour ? "text-ink" : "deep"}`} style={{ background: colour }}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-[12vw] top-[16svh] w-[62vw] opacity-90 max-lg:hidden lg:-right-[4vw] lg:top-1/2 lg:w-[46vw] lg:-translate-y-1/2">
        <Thing photo={studio(thing)} eager sizes="46vw" className="lift mx-auto max-h-[78svh] w-auto max-w-full" />
      </div>
      <div className="wrap relative pb-20 pt-28 md:pt-32">
        <h1 className="wide max-w-[12ch] text-[clamp(3rem,10vw,10.5rem)]">{title}</h1>
        <div className="mt-10 max-w-xl md:mt-14">{children}</div>
      </div>
    </div>
  );
}
