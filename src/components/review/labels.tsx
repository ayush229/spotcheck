import { Check, CircleDashed, CircleHelp, SearchX, Split, X } from "lucide-react";
import type { ClaimKind, PanelRole, PanelStance, Verdict } from "@/lib/review/types";

export const VERDICT: Record<Verdict, { label: string; tone: string; color: string; icon: typeof Check }> = {
  pending: { label: "Still checking", tone: "text-ink-3", color: "var(--ink-3)", icon: CircleDashed },
  supported: { label: "Backed by your sources", tone: "text-ok", color: "var(--ok)", icon: Check },
  partial: { label: "Only partly backed", tone: "text-warn", color: "var(--warn)", icon: Split },
  contradicted: { label: "Contradicted", tone: "text-bad", color: "var(--bad)", icon: X },
  unsupported: { label: "No source found", tone: "text-none", color: "var(--none)", icon: SearchX },
  unverified: { label: "Not verified", tone: "text-none", color: "var(--none)", icon: CircleHelp },
};

export const KIND: Record<ClaimKind, string> = {
  number: "Number",
  fact: "Fact",
  commitment: "Commitment",
  recommendation: "Recommendation",
  inference: "Inference",
};

export const ROLE: Record<PanelRole, { name: string; asks: string }> = {
  checker: { name: "Fact checker", asks: "Is it true?" },
  executive: { name: "Executive", asks: "Does it matter?" },
  adversary: { name: "Skeptic", asks: "What’s the case against it?" },
};
export const ROLE_ORDER: PanelRole[] = ["checker", "executive", "adversary"];

export const STANCE: Record<PanelStance, { label: string; tone: string }> = {
  accept: { label: "Would accept", tone: "text-ok" },
  revise: { label: "Would ask for changes", tone: "text-warn" },
  reject: { label: "Would send back", tone: "text-bad" },
};

export function VerdictLabel({ verdict, className = "" }: { verdict: Verdict; className?: string }) {
  const { label, tone, icon: Icon } = VERDICT[verdict];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${tone} ${className}`}>
      <Icon className="size-4 shrink-0" strokeWidth={2.4} aria-hidden />
      {label}
    </span>
  );
}

export function Stakes({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="flex items-end gap-[3px]" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <i
            key={n}
            className={`w-[3px] rounded-full ${n <= value ? "bg-clay" : "bg-fill-strong"}`}
            style={{ height: 4 + n * 2 }}
          />
        ))}
      </span>
      Stakes {value} of 5
    </span>
  );
}
