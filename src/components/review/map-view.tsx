"use client";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { ClaimScore } from "@/lib/review/budget";
import { layoutGraph } from "@/lib/review/graph";
import type { Claim } from "@/lib/review/types";
import { VERDICT, VerdictLabel } from "./labels";

/** How claims depend on each other: the conclusion at the top, what it rests on below. */
export function MapView({
  claims, scores, onSelect, showVerdicts, dense, action = "Open this claim",
}: {
  claims: Claim[];
  scores: Map<string, ClaimScore>;
  onSelect: (id: string) => void;
  showVerdicts: boolean;
  /** Tighter spacing for narrow places. */
  dense?: boolean;
  action?: string;
}) {
  const graph = useMemo(
    () => layoutGraph(claims, dense ? { column: 44, row: 84, pad: 26 } : undefined),
    [claims, dense],
  );
  const byId = useMemo(() => new Map(claims.map((c) => [c.id, c])), [claims]);
  const at = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const start = useMemo(
    () =>
      [...graph.nodes].sort(
        (a, b) => (scores.get(b.id)?.carries ?? 0) - (scores.get(a.id)?.carries ?? 0),
      )[0]?.id ?? null,
    [graph, scores],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked && at.has(picked) ? picked : start;

  const related = useMemo(() => {
    const set = new Set<string>();
    if (!active) return set;
    const walk = (id: string, up: boolean) => {
      for (const e of graph.edges) {
        const next = up ? (e.from === id ? e.to : null) : e.to === id ? e.from : null;
        if (next && !set.has(next)) {
          set.add(next);
          walk(next, up);
        }
      }
    };
    walk(active, true);
    walk(active, false);
    set.add(active);
    return set;
  }, [active, graph]);

  if (!graph.nodes.length) {
    return <p className="text-ink-2">No claim in this document builds on another, so there’s no map to draw.</p>;
  }

  const claim = active ? byId.get(active) : undefined;
  const carries = active ? (scores.get(active)?.carries ?? 0) : 0;
  const width = Math.max(graph.width, 220);
  const shift = (width - graph.width) / 2;

  return (
    <div>
      <p className="text-ink-2">The conclusion sits at the top. Everything below holds it up.</p>
      <div className="scrollbar-slim mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${graph.height}`}
          className="mx-auto block h-auto w-full"
          style={{ minWidth: Math.round(width * 0.78), maxWidth: width * 1.25 }}
          role="group"
          aria-label="Map of how the claims depend on each other"
        >
          {graph.edges.map((e, i) => {
            const a = at.get(e.from)!;
            const b = at.get(e.to)!;
            const on = related.has(e.from) && related.has(e.to);
            const mid = (a.y + b.y) / 2;
            return (
              <motion.path
                key={`${e.from}-${e.to}`}
                d={`M${a.x + shift} ${a.y} C${a.x + shift} ${mid} ${b.x + shift} ${mid} ${b.x + shift} ${b.y}`}
                fill="none"
                stroke={on ? "var(--clay)" : "var(--line-strong)"}
                strokeWidth={on ? 2.2 : 1.3}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: on ? 0.9 : 0.6 }}
                transition={{ duration: 0.7, delay: Math.min(i * 0.025, 0.5), ease: [0.22, 1, 0.36, 1] }}
              />
            );
          })}
          {graph.nodes.map((n, i) => {
            const c = byId.get(n.id)!;
            const priority = scores.get(n.id)?.priority ?? 0;
            const known = showVerdicts || c.revealed;
            const color = known ? VERDICT[c.verdict].color : "var(--clay)";
            const on = related.has(n.id);
            const r = dense ? 12 + priority * 7 : 14 + priority * 8;
            return (
              <motion.g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={c.statement}
                aria-pressed={active === n.id}
                className="cursor-pointer outline-none focus-visible:[&>circle:last-of-type]:stroke-[3]"
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: on ? 1 : 0.42, scale: 1 }}
                transition={{ delay: 0.12 + Math.min(i * 0.02, 0.4) }}
                onClick={() => setPicked(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPicked(n.id);
                  }
                }}
              >
                {active === n.id && (
                  <circle cx={n.x + shift} cy={n.y} r={r + 5} fill="none" stroke="var(--clay)" strokeWidth="2" />
                )}
                <circle cx={n.x + shift} cy={n.y} r={r} fill="var(--paper)" />
                <circle
                  cx={n.x + shift}
                  cy={n.y}
                  r={r}
                  fill={color}
                  fillOpacity={known ? 0.26 : 0.12 + priority * 0.6}
                  stroke={color}
                  strokeWidth="1.8"
                />
                <text
                  x={n.x + shift}
                  y={n.y + 4.5}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill="var(--ink)"
                >
                  {c.position + 1}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
      {claim && (
        <motion.div
          key={claim.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-2xl bg-fill p-4"
        >
          <p className="font-serif text-xl leading-snug">{claim.statement}</p>
          <p className="mt-1.5 text-sm text-ink-2">
            {carries === 0
              ? "Nothing else rests on this."
              : `${carries} other ${carries === 1 ? "claim rests" : "claims rest"} on this.`}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {showVerdicts || claim.revealed ? <VerdictLabel verdict={claim.verdict} className="text-sm" /> : <span />}
            <button
              type="button"
              onClick={() => onSelect(claim.id)}
              className="rounded-lg py-1 font-medium text-clay-ink underline-offset-4 hover:underline"
            >
              {action}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
