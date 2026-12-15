import "server-only";
import { db, schema } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { buildSample } from "@/lib/review/sample";
import { emptyProgress } from "@/lib/review/types";

/** Gives a new account one finished review to explore. */
export async function seedSampleReview(userId: string) {
  const sample = buildSample();
  const count = sample.claims.length;
  await db.transaction(async (tx) => {
    const reviewId = crypto.randomUUID();
    await tx.insert(schema.reviews).values({
      id: reviewId,
      userId,
      title: sample.title,
      author: sample.author,
      brief: sample.brief,
      content: sample.content,
      contentHash: sha256(sample.content),
      contentKind: "doc",
      wordCount: sample.content.split(/\s+/).filter(Boolean).length,
      isSample: true,
      status: "ready",
      summary: sample.summary,
      conclusion: sample.conclusion,
      missing: sample.missing,
      progress: {
        ...emptyProgress(),
        read: { state: "done", done: count, total: count },
        ground: { state: "done", done: count, total: count },
        panel: { state: "done", done: 3, total: 3 },
        finish: { state: "done", done: 1, total: 1 },
      },
    });
    const sourceId = new Map(sample.sources.map((s) => [s.id, crypto.randomUUID()]));
    const claimId = new Map(sample.claims.map((c) => [c.id, crypto.randomUUID()]));
    await tx.insert(schema.sources).values(
      sample.sources.map((s, position) => ({
        id: sourceId.get(s.id)!,
        reviewId,
        position,
        name: s.name,
        kind: s.kind,
        content: s.content,
      })),
    );
    await tx.insert(schema.claims).values(
      sample.claims.map((c) => ({
        id: claimId.get(c.id)!,
        reviewId,
        position: c.position,
        kind: c.kind,
        statement: c.statement,
        quote: c.quote,
        startAt: c.startAt,
        endAt: c.endAt,
        stakes: c.stakes,
        stakesReason: c.stakesReason,
        verifiability: c.verifiability,
        checkHint: c.checkHint,
        verdict: c.verdict,
        finding: c.finding,
        concern: c.concern,
        disagreement: c.disagreement,
      })),
    );
    await tx.insert(schema.claimEdges).values(
      sample.claims.flatMap((c) =>
        c.dependsOn.map((d) => ({ claimId: claimId.get(c.id)!, dependsOnId: claimId.get(d)! })),
      ),
    );
    await tx.insert(schema.evidence).values(
      sample.claims.flatMap((c) =>
        c.evidence.map((e, position) => ({
          claimId: claimId.get(c.id)!,
          position,
          sourceId: sourceId.get(e.sourceId!)!,
          title: e.title,
          quote: e.quote,
          startAt: e.startAt,
          endAt: e.endAt,
        })),
      ),
    );
    await tx
      .insert(schema.panelReviews)
      .values(sample.panel.map((p) => ({ reviewId, ...p })));
    await tx.insert(schema.panelOpinions).values(
      sample.claims.flatMap((c) =>
        c.opinions.map((o) => ({ claimId: claimId.get(c.id)!, ...o })),
      ),
    );
  });
}
