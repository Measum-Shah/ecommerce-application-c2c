import type { ButtonHTMLAttributes } from "react";
import { formatPrice } from "~/lib/money";

const tones = {
  action: "bg-action text-white hover:bg-action-hover",
  offer: "bg-offer text-ink hover:bg-[#ffc44d]",
  quiet: "border border-current hover:bg-text hover:text-page",
} as const;

export const buttonClass = (tone: keyof typeof tones = "action", extra = "") =>
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-[3px] px-6 font-semibold transition-colors disabled:opacity-50 ${tones[tone]} ${extra}`;

export function Button({
  tone = "action",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return <button type="button" className={buttonClass(tone, className)} {...props} />;
}

export function Price({ paisa, was, className = "" }: { paisa: number; was?: number; className?: string }) {
  return (
    <span className={`figures ${className}`}>
      {was && <span className="sr-only">Now </span>}
      {formatPrice(paisa)}
      {was && (
        <>
          <span className="sr-only">, was </span>
          <s className="ml-[0.6em] text-[0.75em] font-normal text-muted">{formatPrice(was)}</s>
        </>
      )}
    </span>
  );
}
