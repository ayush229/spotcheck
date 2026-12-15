"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import type { Claim } from "@/lib/review/types";
import { signOff } from "@/lib/server/actions";

export function SignOff({
  open, onOpenChange, reviewId, viewerName, claims, picks,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reviewId: string;
  viewerName: string;
  claims: Claim[];
  picks: string[];
}) {
  const router = useRouter();
  const [name, setName] = useState(viewerName);
  const [busy, setBusy] = useState(false);
  const accepted = claims.filter((c) => c.decision === "verified").length;
  const asked = claims.filter((c) => c.decision === "question").length;
  const skipped = claims.length - accepted - asked;
  const left = claims.filter((c) => picks.includes(c.id) && !c.decision).length;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sign off this review"
      description="Your receipt records what you checked and what you skipped, so nobody has to guess later."
    >
      <dl className="mt-5 divide-y divide-line rounded-2xl bg-fill px-4">
        {[
          ["Accepted", accepted],
          ["Sent back as questions", asked],
          ["Not checked", skipped],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between py-2.5">
            <dt className="text-ink-2">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {left > 0 && (
        <p className="mt-3 text-sm text-warn">
          {left} {left === 1 ? "claim on your checklist has" : "claims on your checklist have"} no decision yet.
        </p>
      )}
      <form
        className="mt-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const result = await signOff(reviewId, name);
          if (result.ok) {
            onOpenChange(false);
            router.push(`/app/reviews/${reviewId}/receipt`);
          } else {
            toast.error(result.error);
            setBusy(false);
          }
        }}
      >
        <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" />
        <Button type="submit" className="mt-5 w-full" busy={busy}>Sign off</Button>
      </form>
    </Dialog>
  );
}
