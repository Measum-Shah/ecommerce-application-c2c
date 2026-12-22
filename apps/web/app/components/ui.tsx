import type { ButtonHTMLAttributes } from "react";
import { formatPrice } from "~/lib/money";

const tones = {
  solid: "bg-text text-page hover:bg-accent hover:text-on-accent",
  ink: "button-ink bg-ink text-white hover:bg-accent hover:text-on-accent",
  line: "border-2 border-current hover:bg-text hover:text-page",
} as const;

export const buttonClass = (tone: keyof typeof tones = "solid", extra = "") =>
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 ${tones[tone]} ${extra}`;

export function Button({ tone = "solid", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return <button type="button" className={buttonClass(tone, className)} {...props} />;
}

export function Price({ paisa, was, className = "" }: { paisa: number; was?: number | null; className?: string }) {
  return (
    <span className={`figures whitespace-nowrap ${className}`}>
      {was && <span className="sr-only">Now </span>}
      {formatPrice(paisa)}
      {was && (
        <>
          <span className="sr-only">, was </span>
          <s className="ml-[0.5em] font-normal opacity-75">{formatPrice(was)}</s>
        </>
      )}
    </span>
  );
}
