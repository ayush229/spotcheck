export type BlockKind = "title" | "heading" | "text" | "bullet" | "row";

export interface Block {
  kind: BlockKind;
  start: number;
  end: number;
}

export interface Segment {
  start: number;
  end: number;
  claimId: string | null;
}

/** Splits plain text into display blocks while keeping offsets into the original string. */
export function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let offset = 0;
  let seenTitle = false;
  for (const line of content.split("\n")) {
    const start = offset;
    offset += line.length + 1;
    const trimmed = line.trim();
    if (!trimmed) continue;
    const lead = line.length - line.trimStart().length;
    const end = start + line.trimEnd().length;
    const hash = /^(#{1,6})\s+/.exec(trimmed);
    const bullet = /^[-*•]\s+/.exec(trimmed);
    if (hash) {
      const kind = !seenTitle && hash[1].length === 1 ? "title" : "heading";
      seenTitle = true;
      blocks.push({ kind, start: start + lead + hash[0].length, end });
    } else if (bullet) {
      blocks.push({ kind: "bullet", start: start + lead + bullet[0].length, end });
    } else if (trimmed.includes(" | ")) {
      blocks.push({ kind: "row", start: start + lead, end });
    } else {
      blocks.push({ kind: "text", start: start + lead, end });
    }
  }
  return blocks;
}

/** Cuts a range into plain and claim-covered pieces. Where claims overlap, the first wins. */
export function segment(
  start: number,
  end: number,
  spans: { id: string; start: number; end: number }[],
): Segment[] {
  const out: Segment[] = [];
  let at = start;
  for (const span of spans) {
    const from = Math.max(span.start, at);
    const to = Math.min(span.end, end);
    if (to <= from) continue;
    if (from > at) out.push({ start: at, end: from, claimId: null });
    out.push({ start: from, end: to, claimId: span.id });
    at = to;
  }
  if (at < end) out.push({ start: at, end, claimId: null });
  return out;
}

/** Sentence-sized spans, used where readers mark text themselves. */
export function toSentences(content: string, block: Block): { start: number; end: number }[] {
  if (block.kind === "title" || block.kind === "heading") return [];
  const text = content.slice(block.start, block.end);
  if (block.kind === "row") return [{ start: block.start, end: block.end }];
  const out: { start: number; end: number }[] = [];
  const boundary = /[.!?]["'”’)]*\s+(?=["'“‘(]?[A-Z0-9])/g;
  let from = 0;
  let match: RegExpExecArray | null;
  while ((match = boundary.exec(text))) {
    const stop = match.index + match[0].trimEnd().length;
    // "approx. 12" or "e.g. Four" is not the end of a sentence.
    if (/\b(?:e\.g|i\.e|approx|vs|no|mr|ms|dr|inc|ltd|est)\.$/i.test(text.slice(from, stop))) continue;
    out.push({ start: block.start + from, end: block.start + stop });
    from = match.index + match[0].length;
  }
  if (from < text.length) out.push({ start: block.start + from, end: block.end });
  return out;
}
