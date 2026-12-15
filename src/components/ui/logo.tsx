import { useId } from "react";
import { cn } from "@/lib/cn";

const CHECK = "M18.6 34.6 L28 44.6 L54 11.6";
const BARS = [
  [10, 0.34],
  [20.1, 0.5],
  [30.2, 0.68],
  [40.3, 0.85],
  [50.4, 1],
];

export function Mark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 text-clay", className)} aria-hidden>
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx="30" cy="34" r="24" />
        </clipPath>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="#fff" />
          <path d={CHECK} fill="none" stroke="#000" strokeWidth="14.6" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <g clipPath={`url(#${id}c)`} fill="currentColor">
          {BARS.map(([y, opacity]) => (
            <rect key={y} x="4" y={y} width="54" height="7.6" opacity={opacity} />
          ))}
        </g>
      </g>
      <path d={CHECK} fill="none" stroke="currentColor" strokeWidth="7.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[1.3rem] font-medium tracking-[-0.02em]", className)}>
      <Mark />
      <span className="translate-y-[0.1em] font-serif leading-none">Spotcheck</span>
    </span>
  );
}
