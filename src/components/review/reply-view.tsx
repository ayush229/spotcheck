"use client";
import { Copy, Mail, Share2 } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { draftMessage } from "@/lib/review/message";
import { polishMessage } from "@/lib/server/actions";
import type { Claim } from "@/lib/review/types";

const TONES = [
  { value: "warm", label: "Warmer" },
  { value: "direct", label: "More direct" },
  { value: "brief", label: "Shorter" },
] as const;
const never = () => () => {};

export function ReplyView({
  claims, title, author, sender,
}: {
  claims: Claim[];
  title: string;
  author: string | null;
  sender: string;
}) {
  const asked = useMemo(() => claims.filter((c) => c.decision === "question"), [claims]);
  const draft = useMemo(() => draftMessage({ title, author, sender, claims: asked }), [asked, title, author, sender]);
  // Edits belong to the set of questions they were written for.
  const key = JSON.stringify(draft);
  const [edited, setEdited] = useState<{ key: string; subject: string; body: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const canShare = useSyncExternalStore(never, () => "share" in navigator, () => false);
  const message = edited?.key === key ? edited : draft;
  const set = (patch: Partial<typeof draft>) =>
    setEdited({ key, subject: message.subject, body: message.body, ...patch });

  if (!asked.length) {
    return (
      <div className="py-6 text-center">
        <h2 className="font-serif text-2xl">No questions yet</h2>
        <p className="mx-auto mt-2 max-w-xs text-ink-2">
          Open a claim and choose “Ask the author”. Your questions turn into one message here.
        </p>
      </div>
    );
  }

  const rewrite = async (tone: (typeof TONES)[number]["value"]) => {
    setBusy(tone);
    const result = await polishMessage({ subject: message.subject, body: message.body }, tone);
    setBusy(null);
    if (result.ok) setEdited({ key, ...result.data });
    else toast.error(result.error);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${message.subject}\n\n${message.body}`);
      toast.success("Message copied");
    } catch {
      toast.error("Your browser blocked copying. Select the text instead.");
    }
  };

  return (
    <div>
      <h2 className="font-serif text-2xl tracking-[-0.01em]">
        {asked.length === 1 ? "One question" : `${asked.length} questions`} for {author || "the author"}
      </h2>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-medium">Subject</span>
        <input className={cn(inputClass, "h-11")} value={message.subject} onChange={(e) => set({ subject: e.target.value })} />
      </label>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-sm font-medium">Message</span>
        <textarea
          className={cn(inputClass, "scrollbar-slim h-80 resize-y py-3 leading-relaxed")}
          value={message.body}
          onChange={(e) => set({ body: e.target.value })}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Rewrite the message">
        {TONES.map(({ value, label }) => (
          <Button key={value} size="sm" variant="soft" busy={busy === value} disabled={busy !== null} onClick={() => rewrite(value)}>
            {label}
          </Button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild>
          <a href={`mailto:?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(message.body)}`}>
            <Mail className="size-5" aria-hidden /> Open in email
          </a>
        </Button>
        <Button variant="soft" onClick={copy}>
          <Copy className="size-4.5" aria-hidden /> Copy
        </Button>
        {canShare && (
          <Button
            variant="soft"
            onClick={() => navigator.share({ title: message.subject, text: message.body }).catch(() => {})}
          >
            <Share2 className="size-4.5" aria-hidden /> Share
          </Button>
        )}
      </div>
    </div>
  );
}
