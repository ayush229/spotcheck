"use client";
import { memo, useEffect, useMemo, useRef } from "react";
import { segment, toBlocks, type Block } from "@/lib/review/blocks";
import type { ClaimScore } from "@/lib/review/budget";
import type { Claim } from "@/lib/review/types";

interface Props {
  content: string;
  claims: Claim[];
  scores: Map<string, ClaimScore>;
  picks: Set<string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Fades what can be skipped. Off while claims are still arriving. */
  focus: boolean;
  fresh?: boolean;
  compact?: boolean;
}

export const DocumentView = memo(function DocumentView({
  content, claims, scores, picks, selectedId, onSelect, focus, fresh, compact,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const blocks = useMemo(() => toBlocks(content), [content]);
  const spans = useMemo(
    () =>
      claims
        .filter((c) => c.startAt !== null && c.endAt !== null)
        .map((c) => ({ id: c.id, start: c.startAt!, end: c.endAt! }))
        .sort((a, b) => a.start - b.start || b.end - a.end),
    [claims],
  );
  const byId = useMemo(() => new Map(claims.map((c) => [c.id, c])), [claims]);

  useEffect(() => {
    if (!selectedId || compact) return;
    const node = ref.current?.querySelector<HTMLElement>(`[data-claim="${CSS.escape(selectedId)}"]`);
    if (!node) return;
    const box = node.getBoundingClientRect();
    if (box.top < 110 || box.bottom > window.innerHeight - 190) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    }
  }, [selectedId, compact]);

  const inline = (start: number, end: number) =>
    segment(start, end, spans).map((part) => {
      const text = content.slice(part.start, part.end);
      const claim = part.claimId ? byId.get(part.claimId) : undefined;
      if (!claim) return <span key={part.start} className="plain">{text}</span>;
      const picked = picks.has(claim.id);
      const priority = scores.get(claim.id)?.priority ?? 0.3;
      const heat = focus && !picked ? 5 : Math.round(10 + priority * 40);
      return (
        <span
          key={part.start}
          role="button"
          tabIndex={0}
          data-claim={claim.id}
          data-in={picked || !focus}
          data-active={selectedId === claim.id}
          data-decision={claim.decision && claim.decision !== "skipped" ? claim.decision : undefined}
          data-fresh={fresh}
          aria-pressed={selectedId === claim.id}
          className="mark cursor-pointer"
          style={{ "--heat": heat } as React.CSSProperties}
          onClick={() => onSelect(claim.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(claim.id);
            }
          }}
        >
          {text}
        </span>
      );
    });

  return (
    <div
      ref={ref}
      className={`doc ${compact ? "text-[1.02rem] leading-[1.62] sm:text-[1.08rem]" : "text-[1.14rem] leading-[1.72]"}`}
      data-focus={focus}
    >
      {groupRows(blocks).map((group) => {
        const block = group[0];
        switch (block.kind) {
          case "title":
            return (
              <h1 key={block.start} className={`mb-5 leading-[1.14] font-medium tracking-[-0.018em] ${compact ? "text-[1.55rem] sm:text-[1.8rem]" : "text-[2rem] sm:text-[2.45rem]"}`}>
                {inline(block.start, block.end)}
              </h1>
            );
          case "heading":
            return (
              <h2 key={block.start} className={`mb-2 leading-snug font-semibold tracking-[-0.01em] ${compact ? "mt-5 text-[1.1rem]" : "mt-9 text-[1.32rem]"}`}>
                {inline(block.start, block.end)}
              </h2>
            );
          case "bullet":
            return (
              <div key={block.start} className="my-2 flex gap-3 pl-1">
                <span className="mt-[0.72em] size-1.5 shrink-0 rounded-full bg-ink-3" aria-hidden />
                <p>{inline(block.start, block.end)}</p>
              </div>
            );
          case "row":
            return (
              <div key={block.start} className="scrollbar-slim my-5 overflow-x-auto">
                <table className="w-full border-collapse font-sans text-[0.92rem] leading-snug">
                  <tbody>
                    {group.map((row, i) => (
                      <tr key={row.start} className={`border-b border-line ${i === 0 ? "font-semibold" : ""}`}>
                        {cells(content, row).map((cell) => (
                          <td key={cell.start} className="py-2 pr-5 align-top">{inline(cell.start, cell.end)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return <p key={block.start} className={compact ? "my-3" : "my-4"}>{inline(block.start, block.end)}</p>;
        }
      })}
    </div>
  );
});

export function groupRows(blocks: Block[]): Block[][] {
  const groups: Block[][] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (block.kind === "row" && last?.[0].kind === "row") last.push(block);
    else groups.push([block]);
  }
  return groups;
}

export function cells(content: string, row: Block) {
  const out: { start: number; end: number }[] = [];
  let at = row.start;
  for (const part of content.slice(row.start, row.end).split(" | ")) {
    out.push({ start: at, end: at + part.length });
    at += part.length + 3;
  }
  return out;
}
