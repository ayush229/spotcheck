"use client";
import { Check, ChevronRight, MessageCircleQuestion } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { Plan } from "@/lib/review/budget";
import type { Claim } from "@/lib/review/types";
import { VERDICT } from "./labels";

export function Checklist({
  claims, plan, minutes, showVerdicts, missing, onSelect,
}: {
  claims: Claim[];
  plan: Plan;
  minutes: number;
  showVerdicts: boolean;
  missing: string[];
  onSelect: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const byId = new Map(claims.map((c) => [c.id, c]));
  const picks = plan.picks.flatMap((id) => byId.get(id) ?? []);
  const chosen = new Set(plan.picks);
  const rest = claims.filter((c) => !chosen.has(c.id));
  const decided = picks.filter((c) => c.decision).length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-2xl tracking-[-0.01em]">
          {picks.length === 0
            ? "Nothing needs checking"
            : `Check ${picks.length === 1 ? "this" : "these"} in ${minutes} min`}
        </h2>
        {picks.length > 0 && (
          <span className="shrink-0 text-sm text-ink-2 tabular-nums">{decided} of {picks.length} done</span>
        )}
      </div>
      <ol className="mt-3 -mx-2">
        <AnimatePresence initial={false} mode="popLayout">
          {picks.map((claim) => (
            <motion.li
              key={claim.id}
              layout="position"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18, transition: { duration: 0.15 } }}
            >
              <Row claim={claim} showVerdicts={showVerdicts} onSelect={onSelect} carries={plan.scores.get(claim.id)?.carries ?? 0} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>

      {missing.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold">What isn’t in there</h3>
          <ul className="mt-2 space-y-2 text-ink-2">
            {missing.map((m) => (
              <li key={m} className="flex gap-2.5">
                <span className="mt-[0.65em] h-px w-3 shrink-0 bg-clay" aria-hidden />
                {m}
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-6 border-t border-line pt-4">
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="flex w-full items-center justify-between gap-3 rounded-xl py-2 text-left font-medium text-ink-2 hover:text-ink"
          >
            {rest.length} {rest.length === 1 ? "claim" : "claims"} you can skip
            <ChevronRight className={`size-5 transition-transform duration-300 ${all ? "rotate-90" : ""}`} aria-hidden />
          </button>
          <AnimatePresence initial={false}>
            {all && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="-mx-2 overflow-hidden"
              >
                {rest.map((claim) => (
                  <li key={claim.id}>
                    <Row claim={claim} showVerdicts={showVerdicts} onSelect={onSelect} carries={0} quiet />
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
}

function Row({
  claim, showVerdicts, onSelect, carries, quiet,
}: {
  claim: Claim;
  showVerdicts: boolean;
  onSelect: (id: string) => void;
  carries: number;
  quiet?: boolean;
}) {
  const known = showVerdicts || claim.revealed;
  const { icon: Icon, color, label } = VERDICT[claim.verdict];
  return (
    <button
      type="button"
      onClick={() => onSelect(claim.id)}
      className="group flex w-full items-start gap-3 rounded-2xl px-2 py-3 text-left transition-colors hover:bg-fill"
    >
      <span
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums"
        style={
          claim.decision === "verified"
            ? { background: "var(--ok)", color: "var(--paper)" }
            : claim.decision === "question"
              ? { background: "var(--bad)", color: "var(--paper)" }
              : known
                ? { background: `color-mix(in oklab, ${color} 18%, transparent)`, color }
                : { background: "var(--fill-strong)", color: "var(--ink-2)" }
        }
      >
        {claim.decision === "verified" ? (
          <Check className="size-4" strokeWidth={2.8} aria-label="Accepted" />
        ) : claim.decision === "question" ? (
          <MessageCircleQuestion className="size-4" aria-label="Question for the author" />
        ) : known ? (
          <Icon className="size-4" strokeWidth={2.4} aria-label={label} />
        ) : (
          claim.position + 1
        )}
      </span>
      <span className="min-w-0 grow">
        <span className={`block leading-snug ${quiet ? "text-ink-2" : "font-medium"}`}>{claim.statement}</span>
        {!quiet && (
          <span className="mt-0.5 block text-sm leading-snug text-ink-2">
            {claim.stakesReason}
            {carries > 1 && ` ${carries} other claims rest on it.`}
          </span>
        )}
      </span>
      <ChevronRight className="mt-1 size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </button>
  );
}
