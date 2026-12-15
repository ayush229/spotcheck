"use client";
import { AnimatePresence, motion } from "motion/react";
import { Slider } from "radix-ui";
import { formatMinutes, type Plan } from "@/lib/review/budget";
import { cn } from "@/lib/cn";

export const STOPS = [1, 2, 3, 5, 7, 10, 15, 20, 30];
export const nearestStop = (minutes: number) =>
  STOPS.reduce((best, s) => (Math.abs(s - minutes) < Math.abs(best - minutes) ? s : best));

export function BudgetDock({
  minutes, onChange, onCommit, plan, total, className, children,
}: {
  minutes: number;
  onChange: (minutes: number) => void;
  onCommit?: (minutes: number) => void;
  plan: Plan;
  total: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const index = STOPS.indexOf(nearestStop(minutes));
  const everything = plan.overflow.length === 0;
  return (
    <div className={cn("glass-strong rounded-[1.6rem] px-4 pt-3 pb-3.5 sm:px-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-[0.95rem] leading-tight" aria-live="polite">
          <span className="font-semibold">
            Check{" "}
            <span className="inline-grid overflow-hidden align-bottom text-clay-ink tabular-nums">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={plan.picks.length}
                  initial={{ y: "90%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-90%", opacity: 0 }}
                  className="col-start-1 row-start-1"
                >
                  {plan.picks.length}
                </motion.span>
              </AnimatePresence>
            </span>{" "}
            of {total} claims
          </span>
          <span className="block text-sm text-ink-2">
            {everything
              ? `Everything worth checking, ${formatMinutes(plan.seconds)}`
              : `${plan.overflow.length} more if you have longer`}
          </span>
        </p>
        {children}
      </div>
      <div className="mt-2.5 flex items-center gap-3.5">
        <Slider.Root
          className="relative flex h-7 grow touch-none items-center select-none"
          min={0}
          max={STOPS.length - 1}
          step={1}
          value={[index]}
          onValueChange={([i]) => onChange(STOPS[i])}
          onValueCommit={([i]) => onCommit?.(STOPS[i])}
        >
          <Slider.Track className="relative h-2 grow overflow-hidden rounded-full bg-fill-strong">
            <Slider.Range className="absolute h-full rounded-full bg-linear-to-r from-[color-mix(in_oklab,var(--clay)_45%,transparent)] to-clay" />
          </Slider.Track>
          <Slider.Thumb
            className="block size-7 cursor-grab rounded-full border border-white/70 bg-[radial-gradient(circle_at_32%_26%,#fff,#ffe9dc_42%,#f1b79c)] shadow-[0_3px_10px_rgb(90_40_15/0.4),inset_0_-2px_5px_rgb(190_90_50/0.35)] transition-transform hover:scale-108 active:scale-95 active:cursor-grabbing"
            aria-label="Time you have"
            aria-valuetext={`${STOPS[index]} minutes`}
          />
        </Slider.Root>
        <span className="w-[4.2rem] text-right font-serif text-xl leading-none tracking-[-0.02em] tabular-nums">
          {STOPS[index]} <span className="text-base text-ink-2">min</span>
        </span>
      </div>
    </div>
  );
}
