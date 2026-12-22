import { useState } from "react";
import { formatPrice } from "~/lib/money";

const say = (date: string, o: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
/** A round step that gives three to six lines. */
function niceStep(max: number) {
  const rough = max / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * size).find((n) => n >= rough)!;
}

const W = 470, H = 230, LEFT = 38, BOTTOM = 28, TOP = 10;

export function SalesChart({ days: raw }: { days: { date: string; amount: number }[] }) {
  const days = raw.map((d) => ({ amount: d.amount, label: say(d.date, { weekday: "long", day: "numeric", month: "long" }), short: say(d.date, { day: "numeric", month: "short" }) }));
  const best = days.reduce((a, b, i) => (b.amount > days[a]!.amount ? i : a), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const shown = days[picked ?? best]!;
  const top = Math.max(...days.map((d) => d.amount));
  const step = niceStep(top);
  const max = Math.ceil(top / step) * step;
  const slot = (W - LEFT) / days.length;
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / max);

  return (
    <figure>
      <figcaption aria-live="polite" className="flex flex-wrap items-baseline gap-x-3">
        <span className="figures text-3xl font-semibold">{formatPrice(shown.amount)}</span>
        <span className="text-muted">{picked === null ? "Best day, " : ""}{shown.label}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" role="group" aria-label="Sales for each of the last 14 days" onMouseLeave={() => setPicked(null)}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={LEFT - 10} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--muted)">{v >= 100000 ? `${v / 100000}k` : v / 100}</text>
          </g>
        ))}
        {days.map((d, i) => (
          <g
            key={d.short} tabIndex={0} role="img" aria-label={`${d.label}: ${formatPrice(d.amount)}`}
            onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onBlur={() => setPicked(null)} onClick={() => setPicked(i)}
          >
            <rect x={LEFT + i * slot} y={TOP} width={slot} height={H - TOP} fill="transparent" />
            <rect x={LEFT + i * slot + 3} y={y(d.amount)} width={slot - 6} height={H - BOTTOM - y(d.amount)} fill={i === (picked ?? best) ? "var(--color-accent)" : "var(--text)"} />
            {(i % 3 === 0 || i === days.length - 1) && i !== days.length - 2 && (
              <text x={i === days.length - 1 ? W : LEFT + i * slot + slot / 2} y={H - 8} textAnchor={i === days.length - 1 ? "end" : "middle"} fontSize="13" fill="var(--muted)">{d.short}</text>
            )}
          </g>
        ))}
      </svg>
    </figure>
  );
}
