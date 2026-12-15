import type { Claim, Verdict } from "./types";

type Scored = Pick<
  Claim,
  | "id" | "position" | "stakes" | "verifiability" | "verdict" | "concern"
  | "disagreement" | "dependsOn" | "quote" | "evidence"
>;

export interface ClaimScore {
  /** 0 to 1: how likely this claim is to be wrong or unprovable. */
  uncertainty: number;
  /** 0 to 1: stakes × uncertainty, raised when other claims rest on this one. */
  priority: number;
  /** Seconds a person needs to check it. */
  seconds: number;
  /** Claims that depend on this one, directly or through others. */
  carries: number;
}

export interface Plan {
  scores: Map<string, ClaimScore>;
  /** Claims worth checking in the time available, most urgent first. */
  picks: string[];
  seconds: number;
  /** Claims that matter but don’t fit. */
  overflow: string[];
}

const BASE_UNCERTAINTY: Record<Verdict, number> = {
  pending: 0.5,
  supported: 0.1,
  partial: 0.62,
  contradicted: 1,
  unsupported: 0.75,
  unverified: 0.6,
};

const CHECK_SECONDS: Record<Verdict, number> = {
  pending: 45,
  supported: 15,
  partial: 35,
  contradicted: 30,
  unsupported: 60,
  unverified: 60,
};

/** Below this, a claim is either harmless or already backed by a source. */
export const WORTH_CHECKING = 0.14;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function countCarried(claims: Scored[]): Map<string, number> {
  const dependents = new Map<string, string[]>();
  for (const claim of claims) {
    for (const id of claim.dependsOn) {
      dependents.set(id, [...(dependents.get(id) ?? []), claim.id]);
    }
  }
  const result = new Map<string, number>();
  for (const claim of claims) {
    const seen = new Set<string>();
    const queue = [claim.id];
    while (queue.length) {
      for (const next of dependents.get(queue.pop()!) ?? []) {
        if (next !== claim.id && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    result.set(claim.id, seen.size);
  }
  return result;
}

export function scoreClaims(claims: Scored[]): Map<string, ClaimScore> {
  const carried = countCarried(claims);
  return new Map(
    claims.map((claim) => {
      const panel = 0.25 * (claim.concern / 3) + 0.2 * claim.disagreement;
      const uncertainty = clamp(BASE_UNCERTAINTY[claim.verdict] + panel, 0.05, 1);
      const carries = carried.get(claim.id) ?? 0;
      const priority = clamp(
        (claim.stakes / 5) * uncertainty * (0.75 + 0.25 * Math.min(1, carries / 4)),
        0,
        1,
      );
      const reading = claim.quote.split(/\s+/).length / 3.5;
      const hard = (5 - claim.verifiability) * 8;
      const seconds = Math.round(CHECK_SECONDS[claim.verdict] + reading + hard);
      return [claim.id, { uncertainty, priority, seconds, carries }];
    }),
  );
}

/** Same input, same plan: claims are taken by priority per second until the time is used. */
export function planReview(claims: Scored[], minutes: number): Plan {
  const scores = scoreClaims(claims);
  const order = new Map(claims.map((c) => [c.id, c.position]));
  const worthy = claims.filter((c) => scores.get(c.id)!.priority >= WORTH_CHECKING);
  const ranked = worthy
    .map((c) => ({ id: c.id, ...scores.get(c.id)! }))
    .sort(
      (a, b) =>
        b.priority / b.seconds - a.priority / a.seconds || order.get(a.id)! - order.get(b.id)!,
    );

  const budget = minutes * 60;
  const picks: typeof ranked = [];
  let seconds = 0;
  for (const item of ranked) {
    if (picks.length === 0 || seconds + item.seconds <= budget) {
      picks.push(item);
      seconds += item.seconds;
    }
  }
  const chosen = new Set(picks.map((p) => p.id));
  const urgent = (a: { id: string; priority: number }, b: { id: string; priority: number }) =>
    b.priority - a.priority || order.get(a.id)! - order.get(b.id)!;
  return {
    scores,
    picks: [...picks].sort(urgent).map((p) => p.id),
    seconds,
    overflow: ranked.filter((r) => !chosen.has(r.id)).sort(urgent).map((r) => r.id),
  };
}

/** What a careful reader would spend: reading the text once, then checking what needs it. */
export function readerCost(wordCount: number, claims: Scored[]) {
  const scores = scoreClaims(claims);
  const reading = (wordCount / 230) * 60;
  const checking = [...scores.values()]
    .filter((s) => s.priority >= WORTH_CHECKING)
    .reduce((sum, s) => sum + s.seconds, 0);
  return { reading, checking, minutes: Math.max(1, Math.round((reading + checking) / 60)) };
}

export function formatMinutes(seconds: number): string {
  if (seconds < 60) return "under a minute";
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}
