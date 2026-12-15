"use client";
import { useEffect, useMemo, useState } from "react";
import { BudgetDock } from "@/components/review/budget-dock";
import { ClaimPanel, type ClaimEdit } from "@/components/review/claim-panel";
import { DocumentView } from "@/components/review/document-view";
import { MapView } from "@/components/review/map-view";
import { Dialog } from "@/components/ui/dialog";
import { planReview } from "@/lib/review/budget";
import { cn } from "@/lib/cn";
import { useDesktop } from "@/lib/use-desktop";
import type { Claim, SourceRef } from "@/lib/review/types";

export interface DemoData {
  content: string;
  claims: Claim[];
  sources: SourceRef[];
}



/** The real review screen, running on the example document. */
export function LiveDemo({ data }: { data: DemoData }) {
  const [minutes, setMinutes] = useState(30);
  const [focus, setFocus] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, ClaimEdit>>({});
  const claims = useMemo(
    () => data.claims.map((c) => (edits[c.id] ? { ...c, ...edits[c.id] } : c)),
    [data.claims, edits],
  );
  const plan = useMemo(() => planReview(claims, minutes), [claims, minutes]);
  const picks = useMemo(() => new Set(plan.picks), [plan]);
  const selected = claims.find((c) => c.id === selectedId);

  // Opens with everything marked, then narrows to what fits in two minutes.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const steps: [number, () => void][] = [
      [calm ? 0 : 900, () => setFocus(true)],
      [calm ? 0 : 1400, () => setMinutes(10)],
      [calm ? 0 : 1900, () => setMinutes(5)],
      [calm ? 0 : 2400, () => setMinutes(2)],
    ];
    const timers = steps.map(([delay, run]) => setTimeout(run, delay));
    const stop = () => {
      timers.forEach(clearTimeout);
      setFocus(true);
    };
    window.addEventListener("pointerdown", stop, { once: true });
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", stop);
    };
  }, []);

  return (
    <div className="min-w-0">
      <div className="sheet rounded-[1.75rem] px-5 pt-7 pb-8 sm:px-10 sm:pt-10">
        <DocumentView
          content={data.content}
          claims={claims}
          scores={plan.scores}
          picks={picks}
          selectedId={selectedId}
          onSelect={setSelectedId}
          focus={focus}
          compact
        />
      </div>
      <div className="sticky bottom-4 z-10 mx-auto mt-[-1.5rem] w-[calc(100%-1.5rem)] max-w-lg">
        <BudgetDock minutes={minutes} onChange={setMinutes} plan={plan} total={claims.length} />
      </div>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected?.statement ?? "Claim"}
        hideTitle
      >
        {selected && (
          <ClaimPanel
            demo
            commitFirst
            claim={selected}
            claims={claims}
            sources={data.sources}
            onSelect={setSelectedId}
            onEdit={(patch) =>
              setEdits((all) => ({ ...all, [selected.id]: { ...all[selected.id], ...patch } }))
            }
          />
        )}
      </Dialog>
    </div>
  );
}

/** One claim, with the answer held back until the visitor decides. */
export function ClaimDemo({ data, claimId }: { data: DemoData; claimId: string }) {
  const [edit, setEdit] = useState<ClaimEdit>({});
  const claim = { ...data.claims.find((c) => c.id === claimId)!, ...edit };
  return (
    <div className="glass rounded-[2rem] p-5 sm:p-8">
      <ClaimPanel
        demo
        commitFirst
        claim={claim}
        claims={data.claims}
        sources={data.sources}
        onSelect={() => {}}
        onEdit={(patch) => setEdit((e) => ({ ...e, ...patch }))}
      />
      {edit.revealed && (
        <button
          type="button"
          onClick={() => setEdit({})}
          className="mt-4 rounded-lg py-1 font-medium text-clay-ink underline-offset-4 hover:underline"
        >
          Start over
        </button>
      )}
    </div>
  );
}

export function MapDemo({ data }: { data: DemoData }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const desktop = useDesktop();
  const plan = useMemo(() => planReview(data.claims, 10), [data.claims]);
  const claim = data.claims.find((c) => c.id === openId);
  return (
    <>
      <MapView claims={data.claims} scores={plan.scores} onSelect={setOpenId} showVerdicts dense={!desktop} action="See the evidence" />
      <Dialog
        open={Boolean(claim)}
        onOpenChange={(open) => !open && setOpenId(null)}
        title={claim?.statement ?? "Claim"}
        hideTitle
      >
        {claim && (
          <ClaimPanel
            demo
            commitFirst={false}
            claim={claim}
            claims={data.claims}
            sources={data.sources}
            onSelect={setOpenId}
            onEdit={() => {}}
          />
        )}
      </Dialog>
    </>
  );
}

const LINES = [
  "The two trial clinics saw 6,240 patients over six months, an average of 1,040 a month.",
  "Of those, 1,560 came after 5 pm, which is one in four visits.",
  "We surveyed 400 patients and 312 replied, a response rate of 87%.",
  "Evening opening cost $96,000 across two clinics, or $8,000 per clinic per month.",
];
const WRONG = 2;

export function SpotTheMistake() {
  const [choice, setChoice] = useState<number | null>(null);
  const right = choice === WRONG;
  return (
    <div>
      <div className="sheet rounded-[1.75rem] p-2 sm:p-3" role="group" aria-label="Choose the altered sentence">
        {LINES.map((line, i) => {
          const revealed = choice !== null;
          return (
            <button
              key={line}
              type="button"
              disabled={revealed}
              onClick={() => setChoice(i)}
              className={cn(
                "block w-full rounded-2xl px-4 py-3.5 text-left font-serif text-[1.15rem] leading-snug transition-[background-color,opacity] duration-300 sm:px-5 sm:text-[1.25rem]",
                !revealed && "hover:bg-[color-mix(in_oklab,var(--clay)_20%,transparent)]",
                revealed && i === WRONG && "bg-[color-mix(in_oklab,var(--ok)_22%,transparent)]",
                revealed && i === choice && i !== WRONG && "bg-[color-mix(in_oklab,var(--bad)_18%,transparent)]",
                revealed && i !== WRONG && i !== choice && "opacity-50",
              )}
            >
              {line}
            </button>
          );
        })}
      </div>
      <p className="mt-4 min-h-14 px-2 text-ink-2" aria-live="polite">
        {choice === null ? (
          "One of these has been changed. Select it."
        ) : (
          <>
            <span className={cn("font-semibold", right ? "text-ok" : "text-bad")}>
              {right ? "You caught it." : "Not that one."}
            </span>{" "}
            312 of 400 is 78%, so the 87% can’t be right. Two digits were swapped.
          </>
        )}
      </p>
    </div>
  );
}
