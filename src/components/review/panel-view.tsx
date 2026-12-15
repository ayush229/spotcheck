"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Claim, PanelReview } from "@/lib/review/types";
import { ROLE, ROLE_ORDER, STANCE } from "./labels";

/** Three readers on one scale. The distance between them is what matters. */
export function ConcernScale({ claim }: { claim: Claim }) {
  const groups = [0, 1, 2, 3].map((level) =>
    ROLE_ORDER.filter((role) => claim.opinions.find((o) => o.role === role)?.concern === level),
  );
  return (
    <div className="relative mt-1 grid grid-cols-4 pt-3" aria-hidden>
      <span className="absolute inset-x-[12.5%] top-[1.3rem] h-px bg-line-strong" />
      {groups.map((roles, level) => (
        <div key={level} className="flex flex-col items-center gap-1">
          <span className={`relative size-3.5 rounded-full border-2 ${roles.length ? "border-clay bg-clay" : "border-line-strong bg-paper"}`} />
          <span className="text-center text-xs leading-tight text-ink-2">
            {roles.map((r) => (
              <span key={r} className="block">{ROLE[r].name}</span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function PanelView({
  panel, claims, gated, running, onSelect,
}: {
  panel: PanelReview[];
  claims: Claim[];
  /** Holds the opinions back until the reader has formed one. */
  gated: boolean;
  running: boolean;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(!gated);
  const split = claims
    .filter((c) => c.disagreement >= 0.6)
    .sort((a, b) => b.disagreement * b.stakes - a.disagreement * a.stakes)
    .slice(0, 5);

  if (!panel.length) {
    return (
      <p className="text-ink-2">
        {running
          ? "Three readers are going through the document separately. Their views will appear here."
          : "The panel hasn’t read this document."}
      </p>
    );
  }
  if (!open) {
    return (
      <div className="py-6 text-center">
        <h2 className="font-serif text-2xl">The panel has a view</h2>
        <p className="mx-auto mt-2 max-w-xs text-ink-2">
          Check a claim or two yourself first. You’ll judge better before you hear theirs.
        </p>
        <Button variant="soft" className="mt-5" onClick={() => setOpen(true)}>Show me anyway</Button>
      </div>
    );
  }
  return (
    <div>
      <div className="divide-y divide-line">
        {ROLE_ORDER.flatMap((role) => panel.find((p) => p.role === role) ?? []).map((p, i) => (
          <motion.section
            key={p.role}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            className="py-4 first:pt-0"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="font-semibold">{ROLE[p.role].name}</h2>
              <span className={`text-sm font-medium ${STANCE[p.stance].tone}`}>{STANCE[p.stance].label}</span>
            </div>
            <p className="mt-1.5 font-serif text-[1.08rem] leading-relaxed">{p.overall}</p>
          </motion.section>
        ))}
      </div>
      {split.length > 0 && (
        <section className="mt-2 border-t border-line pt-5">
          <h2 className="font-serif text-xl">Where they disagree</h2>
          <p className="mt-1 text-sm text-ink-2">From no concern on the left to serious on the right.</p>
          <ul className="mt-3 space-y-3">
            {split.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  className="block w-full rounded-2xl bg-fill p-4 text-left transition-colors hover:bg-fill-strong"
                >
                  <span className="block leading-snug font-medium">{c.statement}</span>
                  <ConcernScale claim={c} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
