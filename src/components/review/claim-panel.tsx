"use client";
import { ArrowUpRight, Check, MessageCircleQuestion, Minus, ThumbsDown, ThumbsUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { DictateButton } from "@/components/voice/dictate-button";
import { Button } from "@/components/ui/button";
import { FileIcon } from "@/components/ui/file-icon";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import type { Claim, Decision, Evidence, GutVerdict, SourceRef } from "@/lib/review/types";
import { KIND, ROLE, ROLE_ORDER, Stakes, VerdictLabel } from "./labels";

export interface ClaimEdit {
  gut?: GutVerdict;
  revealed?: boolean;
  decision?: Decision | null;
  note?: string;
}

interface Props {
  claim: Claim;
  claims: Claim[];
  sources: SourceRef[];
  commitFirst: boolean;
  locked?: boolean;
  onEdit: (patch: ClaimEdit) => void;
  onSelect: (id: string) => void;
  /** The home page shows the same card without the parts that need an account. */
  demo?: boolean;
}

function Passage({ evidence, source }: { evidence: Evidence; source?: SourceRef }) {
  const host = evidence.url ? new URL(evidence.url).hostname.replace(/^www\./, "") : null;
  let before = "";
  let after = "";
  if (source && evidence.startAt !== null && evidence.endAt !== null) {
    before = source.content.slice(Math.max(0, evidence.startAt - 70), evidence.startAt).split("\n").at(-1)!;
    after = source.content.slice(evidence.endAt, evidence.endAt + 70).split("\n")[0];
  }
  return (
    <figure className="sheet rounded-2xl p-4">
      <blockquote className="font-serif text-[1.02rem] leading-relaxed">
        <span className="text-ink-3">{before}</span>
        <mark className="rounded-md bg-[color-mix(in_oklab,var(--none)_22%,transparent)] box-decoration-clone px-1 py-0.5 text-ink">
          {evidence.quote}
        </mark>
        <span className="text-ink-3">{after}</span>
      </blockquote>
      <figcaption className="mt-3 flex items-center gap-2 text-sm text-ink-2">
        {evidence.url ? (
          <a
            href={evidence.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-w-0 items-center gap-1 font-medium text-clay-ink underline-offset-4 hover:underline"
          >
            <span className="truncate">{evidence.title}</span>
            <span className="shrink-0 text-ink-3">({host})</span>
            <ArrowUpRight className="size-4 shrink-0" aria-hidden />
          </a>
        ) : (
          <>
            <FileIcon kind={source?.kind ?? "text"} className="h-6" />
            <span className="truncate">{evidence.title}</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}

const GUTS: { value: GutVerdict; label: string; icon: typeof Check }[] = [
  { value: "holds", label: "It holds", icon: ThumbsUp },
  { value: "doubt", label: "I doubt it", icon: ThumbsDown },
  { value: "unsure", label: "Can’t tell", icon: Minus },
];

function gutFeedback(claim: Claim): string | null {
  if (!claim.gut || claim.gut === "unsure") return null;
  if (claim.verdict === "unverified" || claim.verdict === "pending") return null;
  const holds = claim.verdict === "supported";
  if ((claim.gut === "holds") === holds) return "Your first call matches the evidence.";
  return claim.gut === "holds"
    ? "You thought this held. The evidence says look again."
    : "You doubted this. The evidence backs it.";
}

export function ClaimPanel({ claim, claims, sources, commitFirst, locked, onEdit, onSelect, demo }: Props) {
  const revealed = claim.revealed || !commitFirst || Boolean(locked);
  const pending = claim.verdict === "pending";
  const byId = new Map(claims.map((c) => [c.id, c]));
  const restsOn = claim.dependsOn.flatMap((id) => byId.get(id) ?? []);
  const carries = claims.filter((c) => c.dependsOn.includes(claim.id));
  const notes = ROLE_ORDER.flatMap((role) => claim.opinions.find((o) => o.role === role && o.note) ?? []);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
        <span>{KIND[claim.kind]}</span>
        <Stakes value={claim.stakes} />
      </div>
      <h3 className="mt-2.5 font-serif text-[1.5rem] leading-[1.22] tracking-[-0.012em]">{claim.statement}</h3>
      {claim.stakesReason && <p className="mt-2 text-ink-2">{claim.stakesReason}</p>}

      <section className="mt-5">
        <h4 className="mb-2 text-sm font-semibold">
          {claim.evidence.length ? "What your sources say" : "How to check it"}
        </h4>
        {claim.evidence.length ? (
          <div className="space-y-2.5">
            {claim.evidence.map((e) => (
              <Passage key={e.id} evidence={e} source={sources.find((s) => s.id === e.sourceId)} />
            ))}
          </div>
        ) : (
          <p className="text-ink-2">{pending ? "Looking through your sources now." : claim.checkHint}</p>
        )}
      </section>

      <AnimatePresence mode="wait" initial={false}>
        {!revealed ? (
          <motion.section
            key="commit"
            className="mt-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            <h4 className="font-semibold">What’s your call?</h4>
            <p className="mt-0.5 text-sm text-ink-2">Decide first. Then see what Spotcheck found.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {GUTS.map(({ value, label, icon: Icon }) => (
                <Button
                  key={value}
                  variant="soft"
                  disabled={pending}
                  className="h-auto flex-col gap-1.5 py-3 text-sm"
                  onClick={() => onEdit({ gut: value, revealed: true })}
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </Button>
              ))}
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="answer"
            className="mt-6"
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          >
            <div className="rounded-2xl bg-fill p-4">
              <VerdictLabel verdict={claim.verdict} className="text-[1.02rem]" />
              {claim.finding && <p className="mt-1.5 leading-relaxed">{claim.finding}</p>}
              {gutFeedback(claim) && <p className="mt-2.5 text-sm text-ink-2">{gutFeedback(claim)}</p>}
            </div>

            {notes.length > 0 && (
              <div className="mt-5">
                <h4 className="mb-2 text-sm font-semibold">What the panel thinks</h4>
                <ul className="space-y-2">
                  {notes.map((o) => (
                    <li key={o.role} className="flex gap-3">
                      <span className="w-24 shrink-0 text-sm leading-6 text-ink-3">{ROLE[o.role].name}</span>
                      <span className="leading-6">{o.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!demo && (
              <div className="mt-6">
                <h4 className="mb-2 text-sm font-semibold">Your decision</h4>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Your decision">
                  <DecisionButton
                    on={claim.decision === "verified"}
                    tone="ok"
                    disabled={locked || pending}
                    onClick={() => onEdit({ decision: claim.decision === "verified" ? null : "verified" })}
                  >
                    <Check className="size-4.5" aria-hidden /> Accept it
                  </DecisionButton>
                  <DecisionButton
                    on={claim.decision === "question"}
                    tone="bad"
                    disabled={locked || pending}
                    onClick={() => onEdit({ decision: claim.decision === "question" ? null : "question" })}
                  >
                    <MessageCircleQuestion className="size-4.5" aria-hidden /> Ask the author
                  </DecisionButton>
                </div>
                <NoteField key={claim.id} claim={claim} locked={locked} onSave={(note) => onEdit({ note })} />
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {!demo && (restsOn.length > 0 || carries.length > 0) && (
        <div className="mt-6 space-y-4 border-t border-line pt-5">
          {[
            { title: "This rests on", list: restsOn },
            { title: "Resting on this", list: carries },
          ].map(
            ({ title, list }) =>
              list.length > 0 && (
                <div key={title}>
                  <h4 className="mb-1 text-sm font-semibold">{title}</h4>
                  {list.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelect(c.id)}
                      className="-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-2 text-left leading-snug text-ink-2 transition-colors hover:bg-fill hover:text-ink"
                    >
                      {c.statement}
                    </button>
                  ))}
                </div>
              ),
          )}
        </div>
      )}
    </div>
  );
}

function DecisionButton({
  on, tone, className, ...props
}: React.ComponentProps<"button"> & { on: boolean; tone: "ok" | "bad" }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "flex h-12 items-center justify-center gap-2 rounded-2xl font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60",
        on
          ? tone === "ok"
            ? "bg-ok text-paper"
            : "bg-bad text-paper"
          : "bg-fill text-ink hover:bg-fill-strong",
        className,
      )}
      {...props}
    />
  );
}

function NoteField({ claim, locked, onSave }: { claim: Claim; locked?: boolean; onSave: (note: string) => void }) {
  const [text, setText] = useState(claim.note);
  const asking = claim.decision === "question";
  const commit = (value: string) => value !== claim.note && onSave(value);
  return (
    <div className="relative mt-2.5">
      <textarea
        value={text}
        disabled={locked}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => commit(text)}
        rows={asking || text ? 3 : 1}
        maxLength={2000}
        aria-label={asking ? "Your question for the author" : "Note"}
        placeholder={asking ? "Ask in your own words, or leave it to us" : "Add a note"}
        className={cn(inputClass, "block resize-none py-3 pr-13 leading-normal")}
      />
      {!locked && (
        <DictateButton
          className="absolute right-1 bottom-1"
          label="Dictate a note"
          onText={(said) => {
            const next = `${text}${text && !/\s$/.test(text) ? " " : ""}${said}`;
            setText(next);
            commit(next);
          }}
        />
      )}
    </div>
  );
}
