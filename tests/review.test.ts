import { describe, expect, it } from "vitest";
import { segment, toBlocks, toSentences } from "@/lib/review/blocks";
import { planReview, scoreClaims } from "@/lib/review/budget";
import { layoutGraph } from "@/lib/review/graph";
import { createArrayStream } from "@/lib/review/json-stream";
import { createLocator } from "@/lib/review/locate";
import { draftMessage } from "@/lib/review/message";
import { buildSample } from "@/lib/review/sample";
import { PRACTICE_DOCS } from "@/lib/practice/docs";

const sample = buildSample();

describe("locator", () => {
  it("ignores quote style, dashes, case and line breaks", () => {
    const doc = "Intro.\nThe “net” cost\nis 4–5 million, they said.";
    const span = createLocator(doc).find('the "net" cost is 4-5 million')!;
    expect(doc.slice(span.start, span.end)).toBe("The “net” cost\nis 4–5 million");
  });
  it("continues from a position so repeated quotes map in order", () => {
    const doc = "We save 5%. Later we save 5%.";
    const loc = createLocator(doc);
    const first = loc.find("save 5%")!;
    expect(loc.find("save 5%", first.end)!.start).toBeGreaterThan(first.end);
  });
  it("returns null for text that isn't there", () => {
    expect(createLocator("Nothing to see.").find("a wholly different passage")).toBeNull();
  });
  it("recovers a long quote with a small change in the middle", () => {
    const doc =
      "We expect the new plant to be fully operational by the end of the third quarter next year.";
    const span = createLocator(doc).find(
      "We expect the new plant will be operational by the end of the third quarter next year.",
    );
    expect(span).toEqual({ start: 0, end: doc.length - 1 });
  });
});

describe("array stream", () => {
  it("emits each object once, however the text is split", () => {
    const json = JSON.stringify({
      title: "a ] b",
      claims: [{ q: 'x "}]" y' }, { q: "é", d: ["c1"] }],
      end: [{ no: 1 }],
    });
    for (const size of [1, 3, 7, 1000]) {
      const seen: unknown[] = [];
      const stream = createArrayStream("claims", (i) => seen.push(i));
      for (let i = 0; i < json.length; i += size) stream.push(json.slice(i, i + size));
      expect(seen).toEqual([{ q: 'x "}]" y' }, { q: "é", d: ["c1"] }]);
    }
  });
});

describe("sample review", () => {
  it("finds every claim and every source passage word for word", () => {
    for (const claim of sample.claims) {
      expect(claim.startAt, claim.id).not.toBeNull();
      for (const e of claim.evidence) {
        expect(e.startAt, `${claim.id}: ${e.quote}`).not.toBeNull();
      }
    }
  });
  it("links only to claims that exist", () => {
    const ids = new Set(sample.claims.map((c) => c.id));
    for (const c of sample.claims) for (const d of c.dependsOn) expect(ids.has(d)).toBe(true);
  });
  it("has the arithmetic it claims", () => {
    expect(118_400 + 31_500 - 26_900 - 12_600).toBe(110_400);
    expect(84_100 + 31_500 - 26_900 - 12_600).toBe(76_100);
    expect(581_000 - 168_000 - 105_000 + 34_000).toBe(342_000);
    expect((342_000 / 110_400).toFixed(1)).toBe("3.1");
    expect((342_000 / 76_100).toFixed(1)).toBe("4.5");
  });
});

describe("review plan", () => {
  it("stays within the time available and grows with it", () => {
    let last = 0;
    for (const minutes of [1, 2, 5, 10, 30]) {
      const plan = planReview(sample.claims, minutes);
      expect(plan.seconds).toBeLessThanOrEqual(minutes * 60);
      expect(plan.picks.length).toBeGreaterThanOrEqual(last);
      last = plan.picks.length;
    }
  });
  it("is the same every time", () => {
    expect(planReview(sample.claims, 5).picks).toEqual(
      planReview([...sample.claims].reverse(), 5).picks,
    );
  });
  it("never sends you to a supported claim nobody doubts", () => {
    const { picks } = planReview(sample.claims, 30);
    expect(picks).not.toContain("training");
    expect(picks).not.toContain("upkeep");
  });
  it("puts contradicted, load-bearing claims ahead of the rest", () => {
    expect(planReview(sample.claims, 2).picks).toContain("diesel");
    expect(scoreClaims(sample.claims).get("diesel")!.carries).toBeGreaterThan(2);
  });
  it("copes with nothing to check", () => {
    expect(planReview([], 10).picks).toEqual([]);
  });
});

describe("graph", () => {
  it("places what a claim rests on below it", () => {
    const { nodes, edges } = layoutGraph(sample.claims);
    const y = new Map(nodes.map((n) => [n.id, n.y]));
    for (const e of edges) expect(y.get(e.from)!).toBeGreaterThan(y.get(e.to)!);
  });
  it("survives a circular argument", () => {
    const { edges } = layoutGraph([
      { id: "a", dependsOn: ["b"] },
      { id: "b", dependsOn: ["a"] },
    ]);
    expect(edges).toHaveLength(1);
  });
});

describe("blocks", () => {
  it("rebuilds each block exactly from its segments", () => {
    const spans = sample.claims
      .map((c) => ({ id: c.id, start: c.startAt!, end: c.endAt! }))
      .sort((a, b) => a.start - b.start);
    for (const b of toBlocks(sample.content)) {
      const text = segment(b.start, b.end, spans)
        .map((s) => sample.content.slice(s.start, s.end))
        .join("");
      expect(text).toBe(sample.content.slice(b.start, b.end));
    }
  });
  it("splits sentences without breaking numbers", () => {
    const text = "Costs rose 4.5% in May. Then they fell.";
    const spans = toSentences(text, { kind: "text", start: 0, end: text.length });
    expect(spans.map((s) => text.slice(s.start, s.end))).toEqual([
      "Costs rose 4.5% in May.",
      "Then they fell.",
    ]);
  });
});

describe("practice documents", () => {
  it("have swaps that each match exactly one place and sit inside one sentence", () => {
    for (const doc of PRACTICE_DOCS) {
      const spans = toBlocks(doc.content).flatMap((b) => toSentences(doc.content, b));
      for (const s of doc.swaps) {
        expect(doc.content.split(s.original).length - 1, s.original).toBe(1);
        const at = doc.content.indexOf(s.original);
        const inside = spans.some((p) => p.start <= at && p.end >= at + s.original.length);
        expect(inside, s.original).toBe(true);
      }
    }
  });
});

describe("message", () => {
  it("asks one numbered question per claim", () => {
    const { subject, body } = draftMessage({
      title: "T",
      author: "Priya Nair",
      sender: "Sam",
      claims: sample.claims.slice(2, 4),
    });
    expect(subject).toBe("2 questions on “T”");
    expect(body).toContain("Hi Priya,");
    expect(body).toMatch(/1\. “The city/);
    expect(body).toMatch(/2\. “every diesel/);
  });
});
