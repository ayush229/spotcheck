import "server-only";
import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { connect, explain, type Claude } from "@/lib/ai/client";
import {
  asKind,
  claimSchema,
  groundClaim,
  panelReview,
  readDocument,
  searchClaim,
  writeOnePager,
  type Finding,
  type ReadClaim,
} from "@/lib/ai/tasks";
import { db, schema } from "@/lib/db";
import { createArrayStream } from "@/lib/review/json-stream";
import { createLocator } from "@/lib/review/locate";
import { disagreementOf } from "@/lib/review/sample";
import { emptyProgress, type PanelRole, type Progress } from "@/lib/review/types";

const { reviews, claims, claimEdges, evidence, panelReviews, panelOpinions } = schema;

const LEASE_MS = 90_000;
const MAX_ATTEMPTS = 3;
const ROLES: PanelRole[] = ["checker", "executive", "adversary"];

type ReviewRow = typeof reviews.$inferSelect;
type SourceRow = typeof schema.sources.$inferSelect;

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>) {
  const queue = [...items];
  const lanes = Array.from({ length: Math.min(size, queue.length) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  });
  const results = await Promise.allSettled(lanes);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

const between = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

/** Takes a job if it is free. Two servers can call this at once; only one will get it. */
async function takeLease(id: string): Promise<ReviewRow | null> {
  const now = new Date();
  const [row] = await db
    .update(reviews)
    .set({
      status: "running",
      error: null,
      leaseUntil: new Date(now.getTime() + LEASE_MS),
      attempts: sql`${reviews.attempts} + 1`,
      revision: sql`${reviews.revision} + 1`,
    })
    .where(
      and(
        eq(reviews.id, id),
        or(
          eq(reviews.status, "queued"),
          and(eq(reviews.status, "running"), lt(reviews.leaseUntil, now)),
        ),
      ),
    )
    .returning();
  return row ?? null;
}

class Run {
  private progress: Progress;
  private writes: Promise<unknown> = Promise.resolve();

  constructor(
    private review: ReviewRow,
    private files: SourceRow[],
    private claude: Claude,
  ) {
    this.progress = { ...emptyProgress(), ...review.progress };
  }

  /** Saves progress and tells open pages there is something new to fetch. */
  private save(patch: Partial<typeof reviews.$inferInsert> = {}) {
    const progress = structuredClone(this.progress);
    this.writes = this.writes.then(() =>
      db
        .update(reviews)
        .set({ ...patch, progress, revision: sql`${reviews.revision} + 1` })
        .where(eq(reviews.id, this.review.id)),
    );
    return this.writes;
  }

  async all() {
    if (this.progress.read.state !== "done") await this.read();
    const rows = await db.query.claims.findMany({
      where: eq(claims.reviewId, this.review.id),
      orderBy: claims.position,
      with: { dependsOn: true },
    });
    // Let both finish even if one fails, so a retry only repeats what’s missing.
    const settled = await Promise.allSettled([this.ground(rows), this.panel(rows)]);
    for (const result of settled) if (result.status === "rejected") throw result.reason;
    await this.finish();
  }

  private async read() {
    const { review } = this;
    this.progress.read = { state: "active", done: 0, total: 1 };
    await db.delete(claims).where(eq(claims.reviewId, review.id));
    await this.save();

    const locator = createLocator(review.content);
    let cursor = 0;
    const toRow = (claim: ReadClaim, position: number) => {
      const span = locator.find(claim.quote, cursor);
      if (span) cursor = span.start;
      return {
        reviewId: review.id,
        position,
        kind: asKind(claim.kind),
        statement: claim.statement,
        quote: span ? review.content.slice(span.start, span.end) : claim.quote,
        startAt: span?.start ?? null,
        endAt: span?.end ?? null,
        stakes: between(claim.stakes, 1, 5),
        stakesReason: claim.stakes_reason,
        verifiability: between(claim.verifiability, 1, 5),
        checkHint: claim.check_hint,
        publicFact: claim.public_fact,
      };
    };

    const streamed: ReadClaim[] = [];
    let inserts: Promise<unknown> = Promise.resolve();
    const stream = createArrayStream("claims", (item) => {
      const parsed = claimSchema.safeParse(item);
      if (!parsed.success) return;
      const row = toRow(parsed.data, streamed.length);
      streamed.push(parsed.data);
      inserts = inserts.then(async () => {
        await db.insert(claims).values(row);
        this.progress.read.done = streamed.length;
        await this.save();
      });
      inserts.catch(() => {}); // reported by the await below
    });

    const result = await readDocument(
      this.claude,
      { content: review.content, brief: review.brief, sourceNames: this.files.map((f) => f.name) },
      (delta) => stream.push(delta),
    );
    await inserts;

    // The finished answer is the one that counts. Rebuild if the stream differed from it.
    if (JSON.stringify(streamed) !== JSON.stringify(result.claims)) {
      cursor = 0;
      const rows = result.claims.map(toRow);
      await db.transaction(async (tx) => {
        await tx.delete(claims).where(eq(claims.reviewId, review.id));
        if (rows.length) await tx.insert(claims).values(rows);
      });
    }

    const saved = await db
      .select({ id: claims.id, position: claims.position })
      .from(claims)
      .where(eq(claims.reviewId, review.id));
    const idAt = new Map(saved.map((c) => [c.position, c.id]));
    const idOf = new Map(result.claims.map((c, i) => [c.id, idAt.get(i)!]));
    const edges = result.claims.flatMap((c) =>
      [...new Set(c.depends_on)].flatMap((d) => {
        const claimId = idOf.get(c.id);
        const dependsOnId = idOf.get(d);
        return claimId && dependsOnId && claimId !== dependsOnId ? [{ claimId, dependsOnId }] : [];
      }),
    );
    if (edges.length) await db.insert(claimEdges).values(edges).onConflictDoNothing();

    this.progress.read = { state: "done", done: result.claims.length, total: result.claims.length };
    this.progress.ground = { state: "active", done: 0, total: result.claims.length };
    await this.save({
      title: review.title || result.title.slice(0, 160) || "Untitled document",
      summary: result.summary,
      conclusion: result.conclusion,
      missing: result.missing.slice(0, 4),
    });
  }

  private async ground(rows: (typeof claims.$inferSelect & { dependsOn: { dependsOnId: string }[] })[]) {
    const { review, files, claude } = this;
    const statement = new Map(rows.map((r) => [r.id, r.statement]));
    const pending = rows.filter((r) => r.verdict === "pending");
    this.progress.ground = {
      state: "active",
      done: rows.length - pending.length,
      total: rows.length,
    };

    const check = async (row: (typeof rows)[number]) => {
      const context = {
        statement: row.statement,
        quote: row.quote,
        paragraph: paragraphAround(review.content, row.startAt) || row.quote,
        restsOn: row.dependsOn.flatMap((d) => statement.get(d.dependsOnId) ?? []),
      };
      let result: Finding = files.length
        ? await groundClaim(claude, context, files)
        : {
            verdict: "unverified",
            finding: "You didn’t add any sources, so there’s nothing to check this against.",
            evidence: [],
          };
      const open = result.verdict === "unsupported" || result.verdict === "unverified";
      if (open && row.publicFact && review.webChecks) {
        const web = await searchClaim(claude, context);
        if (web.evidence.length || !files.length) result = web;
      }
      await db.transaction(async (tx) => {
        await tx.delete(evidence).where(eq(evidence.claimId, row.id));
        if (result.evidence.length) {
          await tx.insert(evidence).values(
            result.evidence.map((e, position) => ({
              claimId: row.id,
              position,
              sourceId: e.sourceIndex === null ? null : (files[e.sourceIndex]?.id ?? null),
              url: e.url,
              title: e.title,
              quote: e.quote,
              startAt: e.startAt,
              endAt: e.endAt,
            })),
          );
        }
        await tx
          .update(claims)
          .set({ verdict: result.verdict, finding: result.finding })
          .where(eq(claims.id, row.id));
      });
      this.progress.ground.done++;
      await this.save();
    };

    // The first check writes the sources to the cache, and the rest read from it.
    const [first, ...rest] = [...pending].sort((a, b) => b.stakes - a.stakes);
    if (first) await check(first);
    await pool(rest, 6, check);
    this.progress.ground.state = "done";
    await this.save();
  }

  private async panel(rows: (typeof claims.$inferSelect)[]) {
    const { review, files, claude } = this;
    const existing = await db.query.panelReviews.findMany({
      where: eq(panelReviews.reviewId, review.id),
    });
    const done = new Set(existing.map((p) => p.role));
    this.progress.panel = { state: "active", done: done.size, total: ROLES.length };
    const refs = rows.map((r) => ({ ref: `c${r.position + 1}`, id: r.id, statement: r.statement }));
    const idOf = new Map(refs.map((r) => [r.ref, r.id]));

    await pool(ROLES.filter((r) => !done.has(r)), ROLES.length, async (role) => {
      const result = await panelReview(claude, role, {
        content: review.content,
        brief: review.brief,
        claims: refs,
        files,
      });
      const opinions = new Map(
        result.opinions.flatMap((o) => {
          const claimId = idOf.get(o.ref);
          return claimId ? [[claimId, { claimId, role, concern: o.concern, note: o.note }]] : [];
        }),
      );
      await db.transaction(async (tx) => {
        await tx
          .insert(panelReviews)
          .values({ reviewId: review.id, role, stance: result.stance, overall: result.overall });
        if (opinions.size) await tx.insert(panelOpinions).values([...opinions.values()]);
      });
      this.progress.panel.done++;
      await this.save();
    });
    this.progress.panel.state = "done";
    await this.save();
  }

  private async finish() {
    this.progress.finish = { state: "active", done: 0, total: 1 };
    const rows = await db.query.claims.findMany({
      where: eq(claims.reviewId, this.review.id),
      with: { opinions: true },
    });
    for (const row of rows) {
      const concerns = row.opinions.map((o) => o.concern);
      if (!concerns.length) continue;
      await db
        .update(claims)
        .set({
          concern: concerns.reduce((a, b) => a + b, 0) / concerns.length,
          disagreement: disagreementOf(concerns),
        })
        .where(eq(claims.id, row.id));
    }
    await this.save();

    let onePager = this.review.onePager;
    if (this.review.mode === "preflight" && !onePager) {
      onePager = await writeOnePager(this.claude, {
        content: this.review.content,
        brief: this.review.brief,
        shaky: rows.filter((r) => r.verdict !== "supported").map((r) => r.statement),
      });
    }
    this.progress.finish = { state: "done", done: 1, total: 1 };
    await this.save({ status: "ready", leaseUntil: null, onePager });
  }
}

function paragraphAround(content: string, at: number | null): string {
  if (at === null) return "";
  const start = content.lastIndexOf("\n", at) + 1;
  const end = content.indexOf("\n", at);
  return content.slice(start, end < 0 ? undefined : end).trim();
}

/** Analyses a review. Finished steps are kept, so a second run carries on where the first stopped. */
export async function runReview(id: string): Promise<void> {
  const review = await takeLease(id);
  if (!review) return;
  const controller = new AbortController();
  const heartbeat = setInterval(() => {
    db.update(reviews)
      .set({ leaseUntil: new Date(Date.now() + LEASE_MS) })
      .where(eq(reviews.id, id))
      .returning({ id: reviews.id })
      .then((rows) => {
        if (!rows.length) controller.abort(); // deleted while running
      })
      .catch(() => {});
  }, LEASE_MS / 3);

  try {
    const files = await db.query.sources.findMany({
      where: eq(schema.sources.reviewId, id),
      orderBy: schema.sources.position,
    });
    const claude = await connect(review.userId, { reviewId: id, signal: controller.signal });
    await new Run(review, files, claude).all();
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error(`[review ${id}]`, error instanceof Error ? `${error.name}: ${error.message}` : error);
    await db
      .update(reviews)
      .set({
        status: "failed",
        error: explain(error),
        leaseUntil: null,
        revision: sql`${reviews.revision} + 1`,
      })
      .where(eq(reviews.id, id));
  } finally {
    clearInterval(heartbeat);
  }
}

/** Picks up reviews left behind by a restart or crash. */
async function sweep() {
  const now = new Date();
  const abandoned = await db
    .select({ id: reviews.id, attempts: reviews.attempts })
    .from(reviews)
    .where(
      or(
        and(eq(reviews.status, "running"), lt(reviews.leaseUntil, now)),
        and(eq(reviews.status, "queued"), lt(reviews.createdAt, new Date(now.getTime() - 20_000))),
      ),
    )
    .limit(20);
  const spent = abandoned.filter((r) => r.attempts >= MAX_ATTEMPTS).map((r) => r.id);
  if (spent.length) {
    await db
      .update(reviews)
      .set({
        status: "failed",
        error: "This review was interrupted more than once. Try it again.",
        leaseUntil: null,
        revision: sql`${reviews.revision} + 1`,
      })
      .where(inArray(reviews.id, spent));
  }
  for (const { id, attempts } of abandoned) if (attempts < MAX_ATTEMPTS) void runReview(id);
}

const store = globalThis as unknown as { __spotcheckSweeper?: NodeJS.Timeout };

export function startSweeper() {
  if (store.__spotcheckSweeper) return;
  const tick = () => sweep().catch((error) => console.error("[sweeper]", error));
  store.__spotcheckSweeper = setInterval(tick, 30_000);
  store.__spotcheckSweeper.unref();
  void tick();
}
