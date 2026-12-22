import { useId } from "react";
import { finishes, type Finish, type FinishId } from "~/lib/finishes";

/** Repeating print. Every motif is drawn for this project. */
export function PatternFill({ id, finish, scale = 1 }: { id: string; finish: Finish; scale?: number }) {
  const { print, ground: g, motif: m, accent: a } = finish;
  const size = { ajrak: 80, khes: 32, susi: 36, phulkari: 48, buti: 44, plain: 12, solid: 12 }[print];
  return (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`scale(${scale})`}>
      <rect width={size} height={size} fill={g} />
      {print === "ajrak" && <Ajrak m={m} a={a} g={g} />}
      {print === "khes" && (
        <g fill={m}>
          <path d="M0 0h16v16H0z" opacity=".34" />
          <path d="M16 16h16v16H16z" opacity=".34" />
          <path d="M0 7h32v2H0zM7 0h2v32H7z" opacity=".75" />
          <path d="M0 23h32v1.5H0zM23 0h1.5v32H23z" fill={a} />
        </g>
      )}
      {print === "susi" && (
        <g>
          <path d="M0 0h9v36H0z" fill={m} />
          <path d="M13 0h2v36h-2zM18 0h2v36h-2z" fill={a} />
          <path d="M26 0h3v36h-3z" fill={m} />
        </g>
      )}
      {print === "phulkari" && (
        <g>
          <path d="M24 2l22 22-22 22L2 24z" fill={m} />
          <path d="M24 10l14 14-14 14-14-14z" fill={g} />
          <path d="M24 16l8 8-8 8-8-8z" fill={a} />
          <path d="M0 0l7 0-7 7zM48 0v7l-7-7zM0 48v-7l7 7zM48 48h-7l7-7z" fill={a} />
        </g>
      )}
      {print === "buti" && (
        <g>
          <path d="M11 5c5 4 5 10 0 14-5-4-5-10 0-14z" fill={m} />
          <circle cx="11" cy="23" r="1.8" fill={a} />
          <path d="M33 27c5 4 5 10 0 14-5-4-5-10 0-14z" fill={m} />
          <circle cx="33" cy="1.6" r="1.8" fill={a} />
        </g>
      )}
      {print === "plain" && <path d="M0 6h12M6 0v12" stroke={m} strokeWidth=".7" opacity=".5" />}
    </pattern>
  );
}

function Ajrak({ m, a, g }: { m: string; a: string; g: string }) {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g>
      <g stroke={m} strokeWidth="2" fill="none">
        <circle cx="40" cy="40" r="33" />
        <circle cx="0" cy="0" r="17" />
        <circle cx="80" cy="0" r="17" />
        <circle cx="0" cy="80" r="17" />
        <circle cx="80" cy="80" r="17" />
      </g>
      <circle cx="40" cy="40" r="28" fill={a} />
      {petals.map((r) => (
        <path key={r} d="M40 40c-7-9-6-18 0-25 6 7 7 16 0 25z" fill={m} transform={`rotate(${r} 40 40)`} />
      ))}
      <circle cx="40" cy="40" r="7" fill={g} />
      <circle cx="40" cy="40" r="3" fill={m} />
      <g fill={a}>
        <circle cx="0" cy="0" r="11" />
        <circle cx="80" cy="0" r="11" />
        <circle cx="0" cy="80" r="11" />
        <circle cx="80" cy="80" r="11" />
      </g>
      <g fill={m}>
        <path d="M0-7l3 4 4 3-4 3-3 4-3-4-4-3 4-3zM80-7l3 4 4 3-4 3-3 4-3-4-4-3 4-3z" />
        <path d="M0 73l3 4 4 3-4 3-3 4-3-4-4-3 4-3zM80 73l3 4 4 3-4 3-3 4-3-4-4-3 4-3z" />
        <circle cx="40" cy="1.5" r="2.4" />
        <circle cx="40" cy="78.5" r="2.4" />
        <circle cx="1.5" cy="40" r="2.4" />
        <circle cx="78.5" cy="40" r="2.4" />
      </g>
    </g>
  );
}

/** A flat patterned surface that fills its parent. */
export function Pattern({ finish, scale = 1, className = "" }: { finish: FinishId; scale?: number; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" className={`block h-full w-full ${className}`}>
      <defs>
        <PatternFill id={id} finish={finishes[finish]} scale={scale} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
