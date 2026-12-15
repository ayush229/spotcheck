"use client";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import type { Progress, ReviewMode, Step } from "@/lib/review/types";

export function ProgressCard({
  progress, mode, hasSources,
}: {
  progress: Progress;
  mode: ReviewMode;
  hasSources: boolean;
}) {
  const steps: { key: string; step: Step; label: string; detail: string }[] = [
    {
      key: "read",
      step: progress.read,
      label: "Finding the claims",
      detail: progress.read.done ? `${progress.read.done} so far` : "Reading the document",
    },
    {
      key: "ground",
      step: progress.ground,
      label: hasSources ? "Comparing them with your sources" : "Checking what can be checked",
      detail: progress.ground.total ? `${progress.ground.done} of ${progress.ground.total}` : "",
    },
    {
      key: "panel",
      step: progress.panel,
      label: "Getting three second opinions",
      detail: `${progress.panel.done} of ${progress.panel.total}`,
    },
    {
      key: "finish",
      step: progress.finish,
      label: mode === "preflight" ? "Writing the one-page version" : "Planning your review",
      detail: "",
    },
  ];
  return (
    <div aria-live="polite">
      <h2 className="font-serif text-2xl tracking-[-0.01em]">Reading it so you don’t have to read all of it</h2>
      <p className="mt-1.5 text-ink-2">You can leave this page. We’ll carry on.</p>
      <ol className="mt-5 space-y-4">
        {steps.map(({ key, step, label, detail }) => {
          const share = step.state === "done" ? 1 : step.total ? step.done / step.total : 0;
          return (
            <li key={key} className={`transition-opacity duration-500 ${step.state === "waiting" ? "opacity-50" : ""}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 font-medium">
                  <span className={`grid size-5 place-items-center rounded-full ${step.state === "done" ? "bg-ok text-paper" : "bg-fill-strong"}`}>
                    {step.state === "done" ? (
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    ) : step.state === "active" ? (
                      <span className="size-2 animate-pulse rounded-full bg-clay" />
                    ) : null}
                  </span>
                  {label}
                </span>
                {step.state === "active" && <span className="text-sm text-ink-2 tabular-nums">{detail}</span>}
              </div>
              <div className="mt-2 ml-[1.875rem] h-1 overflow-hidden rounded-full bg-fill-strong">
                <motion.div
                  className="h-full origin-left rounded-full bg-clay"
                  initial={false}
                  animate={{ scaleX: step.state === "active" ? Math.max(0.05, key === "read" ? 0.4 : share) : share }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
