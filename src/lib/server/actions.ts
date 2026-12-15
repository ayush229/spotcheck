"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { checkKey, connect, explain, hasClaude, NotConnectedError, UserFacingError } from "@/lib/ai/client";
import { plantErrors, rewriteMessage, type Tone } from "@/lib/ai/tasks";
import { randomToken, seal, sha256 } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { normalise } from "@/lib/ingest/normalise";
import { countWords, LIMITS } from "@/lib/limits";
import { PRACTICE_DOCS } from "@/lib/practice/docs";
import { toBlocks, toSentences } from "@/lib/review/blocks";
import { planReview } from "@/lib/review/budget";
import { emptyProgress, type DrillPlant, type ReceiptSnapshot } from "@/lib/review/types";
import { allow } from "@/lib/server/guard";
import { getReview, reviewsStartedToday } from "@/lib/server/queries";
import { runReview } from "@/lib/server/runner";
import { requireViewer } from "@/lib/session";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const { reviews, sources, claims, drills, userSettings, auditLog } = schema;

const done = <T,>(data: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });
const GONE = "That review no longer exists.";

async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return done(await work());
  } catch (error) {
    if (!(error instanceof UserFacingError)) {
      console.error("[action]", error instanceof Error ? `${error.name}: ${error.message}` : error);
    }
    return fail(explain(error));
  }
}

const record = (userId: string, action: string, subject?: string) =>
  db.insert(auditLog).values({ userId, action, subject });

/** Caps how often one person can run something that calls Claude. */
async function pace(userId: string, task: string, perHour: number) {
  if (!(await allow(`${task}:${userId}`, perHour, 60 * 60_000))) {
    throw new UserFacingError("You’ve done that a lot in the last hour. Take a short break, then try again.");
  }
}

const id = z.string().min(1).max(64);

/* ---------- starting reviews ---------- */

const file = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.string().max(12),
  content: z.string().min(1).max(LIMITS.sourceChars),
});

const newReview = z.object({
  mode: z.enum(["review", "preflight"]),
  title: z.string().trim().max(160),
  author: z.string().trim().max(80),
  brief: z.string().trim().max(2000),
  content: z.string().min(1),
  contentKind: z.string().max(12),
  webChecks: z.boolean(),
  minutes: z.number().int().min(1).max(30),
  sources: z.array(file).max(LIMITS.sources),
});

export async function createReview(input: z.input<typeof newReview>): Promise<Result<{ id: string }>> {
  const viewer = await requireViewer();
  const parsed = newReview.safeParse(input);
  if (!parsed.success) return fail("Something in the form isn’t valid. Check it and try again.");
  const data = parsed.data;
  return attempt(async () => {
    const content = normalise(data.content);
    if (countWords(content) < 20) {
      throw new UserFacingError("That’s too short to review. Add at least a paragraph.");
    }
    if (content.length > LIMITS.documentChars) {
      throw new UserFacingError("That document is too long. Split it into parts of about 40 pages.");
    }
    const total = data.sources.reduce((sum, s) => sum + s.content.length, 0);
    if (total > LIMITS.totalSourceChars) {
      throw new UserFacingError("Those sources are too long together. Keep the ones that matter most.");
    }
    if (!(await hasClaude(viewer.id))) throw new NotConnectedError();
    if ((await reviewsStartedToday(viewer.id)) >= env.REVIEWS_PER_DAY) {
      throw new UserFacingError(`You’ve reached today’s limit of ${env.REVIEWS_PER_DAY} reviews.`);
    }

    const reviewId = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(reviews).values({
        id: reviewId,
        userId: viewer.id,
        mode: data.mode,
        title: data.title,
        author: data.author || null,
        brief: data.brief,
        content,
        contentHash: sha256(content),
        contentKind: data.contentKind,
        wordCount: countWords(content),
        webChecks: data.webChecks,
        budgetMinutes: data.minutes,
        progress: emptyProgress(),
      });
      if (data.sources.length) {
        await tx.insert(sources).values(
          data.sources.map((s, position) => ({
            reviewId,
            position,
            name: s.name,
            kind: s.kind,
            content: normalise(s.content),
          })),
        );
      }
    });
    after(() => runReview(reviewId));
    revalidatePath("/app");
    return { id: reviewId };
  });
}

export async function retryReview(reviewId: string): Promise<Result<null>> {
  const viewer = await requireViewer();
  return attempt(async () => {
    await pace(viewer.id, "retry", 30);
    const [row] = await db
      .update(reviews)
      .set({ status: "queued", error: null, attempts: 0, revision: sql`${reviews.revision} + 1` })
      .where(
        and(
          eq(reviews.id, id.parse(reviewId)),
          eq(reviews.userId, viewer.id),
          eq(reviews.status, "failed"),
        ),
      )
      .returning({ id: reviews.id });
    if (row) after(() => runReview(row.id));
    return null;
  });
}

/* ---------- working through a review ---------- */

const claimPatch = z
  .object({
    gut: z.enum(["holds", "doubt", "unsure"]).optional(),
    reveal: z.literal(true).optional(),
    decision: z.enum(["verified", "question", "skipped"]).nullable().optional(),
    note: z.string().max(2000).optional(),
  })
  .strict();

export async function updateClaim(
  reviewId: string,
  claimId: string,
  patch: z.input<typeof claimPatch>,
): Promise<Result<null>> {
  const viewer = await requireViewer();
  const parsed = claimPatch.safeParse(patch);
  if (!parsed.success) return fail("That change couldn’t be saved.");
  return attempt(async () => {
    const [review] = await db
      .select({ id: reviews.id, signedAt: reviews.signedAt })
      .from(reviews)
      .where(and(eq(reviews.id, id.parse(reviewId)), eq(reviews.userId, viewer.id)));
    if (!review) throw new UserFacingError(GONE);
    if (review.signedAt) throw new UserFacingError("This review is signed off. Reopen it to make changes.");
    const { gut, reveal, decision, note } = parsed.data;
    const target = and(eq(claims.id, id.parse(claimId)), eq(claims.reviewId, review.id));
    if (gut) {
      // A first impression only counts if it came before the answer.
      await db.update(claims).set({ gut }).where(and(target, isNull(claims.revealedAt)));
    }
    const set: Partial<typeof claims.$inferInsert> = {};
    if (decision !== undefined) {
      set.decision = decision;
      set.decidedAt = decision ? new Date() : null;
    }
    if (note !== undefined) set.note = note;
    if (Object.keys(set).length) await db.update(claims).set(set).where(target);
    if (reveal) {
      await db
        .update(claims)
        .set({ revealedAt: new Date() })
        .where(and(target, isNull(claims.revealedAt)));
    }
    return null;
  });
}

const reviewPatch = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    budgetMinutes: z.number().int().min(1).max(30).optional(),
    addSeconds: z.number().int().min(1).max(120).optional(),
  })
  .strict();

export async function updateReview(
  reviewId: string,
  patch: z.input<typeof reviewPatch>,
): Promise<Result<null>> {
  const viewer = await requireViewer();
  const parsed = reviewPatch.safeParse(patch);
  if (!parsed.success) return fail("That change couldn’t be saved.");
  const { addSeconds, ...set } = parsed.data;
  return attempt(async () => {
    await db
      .update(reviews)
      .set({
        ...set,
        ...(addSeconds
          ? {
              activeSeconds: sql`case when ${reviews.signedAt} is null then ${reviews.activeSeconds} + ${addSeconds} else ${reviews.activeSeconds} end`,
            }
          : {}),
      })
      .where(and(eq(reviews.id, id.parse(reviewId)), eq(reviews.userId, viewer.id)));
    if (set.title) revalidatePath("/app", "layout");
    return null;
  });
}

export async function deleteReview(reviewId: string): Promise<Result<null>> {
  const viewer = await requireViewer();
  return attempt(async () => {
    await db
      .delete(reviews)
      .where(and(eq(reviews.id, id.parse(reviewId)), eq(reviews.userId, viewer.id)));
    await record(viewer.id, "review.deleted", reviewId);
    revalidatePath("/app");
    return null;
  });
}

const draft = z.object({ subject: z.string().max(300), body: z.string().min(1).max(12_000) });

export async function polishMessage(
  input: z.input<typeof draft>,
  tone: Tone,
): Promise<Result<{ subject: string; body: string }>> {
  const viewer = await requireViewer();
  const parsed = draft.safeParse(input);
  const style = z.enum(["warm", "direct", "brief"]).safeParse(tone);
  if (!parsed.success || !style.success) return fail("That message is too long to rewrite.");
  return attempt(async () => {
    await pace(viewer.id, "message", 60);
    return rewriteMessage(await connect(viewer.id), parsed.data, style.data);
  });
}

/* ---------- sign-off ---------- */

export async function signOff(reviewId: string, name: string): Promise<Result<null>> {
  const viewer = await requireViewer();
  const signer = z.string().trim().min(2).max(80).safeParse(name);
  if (!signer.success) return fail("Enter your full name to sign off.");
  return attempt(async () => {
    const review = await getReview(viewer.id, id.parse(reviewId));
    if (!review) throw new UserFacingError(GONE);
    if (review.status !== "ready") throw new UserFacingError("Wait for the analysis to finish first.");
    if (review.signedAt) throw new UserFacingError("This review is already signed off.");
    const signedAt = new Date();
    const { picks, overflow } = planReview(review.claims, 30);
    const rank = new Map([...picks, ...overflow].map((claimId, i) => [claimId, i]));
    const receipt: ReceiptSnapshot = {
      title: review.title,
      author: review.author,
      contentHash: review.contentHash,
      wordCount: review.wordCount,
      signedBy: signer.data,
      signedAt: signedAt.toISOString(),
      activeSeconds: review.activeSeconds,
      budgetMinutes: review.budgetMinutes,
      sources: review.sources.map((s) => s.name),
      items: [...review.claims]
        .sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999) || a.position - b.position)
        .map((c) => ({
          statement: c.statement,
          quote: c.quote,
          stakes: c.stakes,
          verdict: c.verdict,
          decision: c.decision,
          note: c.note,
          evidence: c.evidence.map(({ title, quote, url }) => ({ title, quote, url })),
        })),
    };
    await db
      .update(reviews)
      .set({ signedAt, signedBy: signer.data, receipt })
      .where(and(eq(reviews.id, review.id), eq(reviews.userId, viewer.id), isNull(reviews.signedAt)));
    await record(viewer.id, "review.signed", review.id);
    revalidatePath("/app", "layout");
    return null;
  });
}

export async function reopenReview(reviewId: string): Promise<Result<null>> {
  const viewer = await requireViewer();
  return attempt(async () => {
    await db
      .update(reviews)
      .set({ signedAt: null, signedBy: null, receipt: null, shareToken: null })
      .where(and(eq(reviews.id, id.parse(reviewId)), eq(reviews.userId, viewer.id)));
    await record(viewer.id, "review.reopened", reviewId);
    revalidatePath("/app", "layout");
    return null;
  });
}

export async function shareReceipt(
  reviewId: string,
  on: boolean,
): Promise<Result<{ token: string | null }>> {
  const viewer = await requireViewer();
  return attempt(async () => {
    const token = on ? randomToken() : null;
    const rows = await db
      .update(reviews)
      .set({ shareToken: token })
      .where(
        and(
          eq(reviews.id, id.parse(reviewId)),
          eq(reviews.userId, viewer.id),
          sql`${reviews.signedAt} is not null`,
        ),
      )
      .returning({ id: reviews.id });
    if (!rows.length) throw new UserFacingError("Sign off the review before sharing its receipt.");
    await record(viewer.id, on ? "receipt.shared" : "receipt.unshared", reviewId);
    revalidatePath(`/app/reviews/${reviewId}`, "layout");
    return { token };
  });
}

/* ---------- practice ---------- */

const shuffle = <T,>(items: T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Applies swaps to a document, ignoring any that don’t match exactly one sentence. */
function plant(
  content: string,
  swaps: { original: string; altered: string; why: string }[],
  wanted: number,
): { content: string; plants: DrillPlant[] } {
  const sentences = toBlocks(content).flatMap((b) => toSentences(content, b));
  const used = new Set<number>();
  const chosen = swaps
    .flatMap((swap) => {
      const at = content.indexOf(swap.original);
      if (at < 0 || content.indexOf(swap.original, at + 1) >= 0) return [];
      if (swap.altered === swap.original || /[\n\r]/.test(swap.altered)) return [];
      const sentence = sentences.findIndex((s) => s.start <= at && s.end >= at + swap.original.length);
      if (sentence < 0 || used.has(sentence)) return [];
      used.add(sentence);
      return [{ ...swap, at }];
    })
    .slice(0, wanted)
    .sort((a, b) => a.at - b.at);

  let out = "";
  let from = 0;
  const plants = chosen.map(({ at, original, altered, why }) => {
    out += content.slice(from, at);
    const start = out.length;
    out += altered;
    from = at + original.length;
    return { start, end: out.length, altered, original, why };
  });
  return { content: out + content.slice(from), plants };
}

const newDrill = z.union([
  z.object({ slug: z.string().max(40) }),
  z.object({ title: z.string().trim().max(160), content: z.string() }),
]);

export async function createDrill(input: z.input<typeof newDrill>): Promise<Result<{ id: string }>> {
  const viewer = await requireViewer();
  const parsed = newDrill.safeParse(input);
  if (!parsed.success) return fail("Choose a document to practise on.");
  const data = parsed.data;
  return attempt(async () => {
    let title: string;
    let origin: string;
    let result: ReturnType<typeof plant>;
    const wanted = 3 + (crypto.getRandomValues(new Uint32Array(1))[0] % 2);
    if ("slug" in data) {
      const doc = PRACTICE_DOCS.find((d) => d.slug === data.slug);
      if (!doc) throw new UserFacingError("That practice document isn’t available.");
      title = doc.title;
      origin = doc.slug;
      result = plant(doc.content, shuffle(doc.swaps), wanted);
    } else {
      const content = normalise(data.content);
      if (countWords(content) < LIMITS.practiceMinWords) {
        throw new UserFacingError(`Use a document of at least ${LIMITS.practiceMinWords} words.`);
      }
      if (content.length > LIMITS.practiceChars) {
        throw new UserFacingError("Use a shorter document, up to about ten pages.");
      }
      await pace(viewer.id, "practice", 20);
      const claude = await connect(viewer.id);
      title = data.title || "Your document";
      origin = "own";
      result = plant(content, shuffle(await plantErrors(claude, content)), wanted);
      if (result.plants.length < 2) {
        throw new UserFacingError(
          "We couldn’t hide fair mistakes in that one. Try a document with more figures or dates.",
        );
      }
    }
    const [row] = await db
      .insert(drills)
      .values({ userId: viewer.id, title, origin, content: result.content, plants: result.plants })
      .returning({ id: drills.id });
    revalidatePath("/app/practice");
    return { id: row.id };
  });
}

const submission = z.object({
  flags: z.array(z.object({ start: z.number().int().min(0), end: z.number().int().min(0) })).max(200),
  seconds: z.number().int().min(0).max(24 * 3600),
});

export async function submitDrill(
  drillId: string,
  input: z.input<typeof submission>,
): Promise<Result<null>> {
  const viewer = await requireViewer();
  const parsed = submission.safeParse(input);
  if (!parsed.success) return fail("Your answers couldn’t be read. Try again.");
  return attempt(async () => {
    const mine = and(eq(drills.id, id.parse(drillId)), eq(drills.userId, viewer.id));
    const [drill] = await db.select().from(drills).where(mine);
    if (!drill) throw new UserFacingError("That practice run no longer exists.");
    const overlaps = (f: { start: number; end: number }, p: DrillPlant) =>
      f.start < p.end && f.end > p.start;
    const flags = parsed.data.flags.map((f) => ({
      ...f,
      hit: drill.plants.some((p) => overlaps(f, p)),
    }));
    await db
      .update(drills)
      .set({
        flags,
        caught: drill.plants.filter((p) => flags.some((f) => overlaps(f, p))).length,
        falseAlarms: flags.filter((f) => !f.hit).length,
        seconds: parsed.data.seconds,
        submittedAt: new Date(),
      })
      .where(and(mine, isNull(drills.submittedAt)));
    revalidatePath("/app/practice", "layout");
    return null;
  });
}

/* ---------- settings ---------- */

const preferences = z
  .object({
    commitFirst: z.boolean().optional(),
    webChecks: z.boolean().optional(),
    defaultMinutes: z.number().int().min(1).max(30).optional(),
  })
  .strict();

async function saveSettings(userId: string, set: Partial<typeof userSettings.$inferInsert>) {
  await db
    .insert(userSettings)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...set, updatedAt: new Date() } });
  revalidatePath("/app", "layout");
}

export async function updatePreferences(input: z.input<typeof preferences>): Promise<Result<null>> {
  const viewer = await requireViewer();
  const parsed = preferences.safeParse(input);
  if (!parsed.success || !Object.keys(parsed.data).length) return fail("That setting couldn’t be saved.");
  return attempt(async () => {
    await saveSettings(viewer.id, parsed.data);
    return null;
  });
}

export async function saveApiKey(input: string): Promise<Result<{ hint: string }>> {
  const viewer = await requireViewer();
  const key = input.trim();
  if (!/^sk-ant-[\w-]{20,300}$/.test(key)) {
    return fail("That doesn’t look like a Claude API key. It starts with sk-ant-.");
  }
  return attempt(async () => {
    await pace(viewer.id, "key", 20);
    await checkKey(key);
    const hint = `sk-ant-…${key.slice(-4)}`;
    await saveSettings(viewer.id, { apiKeyCipher: seal(key, viewer.id), apiKeyHint: hint });
    await record(viewer.id, "key.saved");
    return { hint };
  });
}

export async function removeApiKey(): Promise<Result<null>> {
  const viewer = await requireViewer();
  return attempt(async () => {
    await saveSettings(viewer.id, { apiKeyCipher: null, apiKeyHint: null });
    await record(viewer.id, "key.removed");
    return null;
  });
}
