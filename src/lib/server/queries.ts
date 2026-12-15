import "server-only";
import { and, count, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { scoreClaims, WORTH_CHECKING } from "@/lib/review/budget";
import type {
  LiveReview,
  ReceiptSnapshot,
  ReviewDetail,
  ReviewMode,
  ReviewStatus,
} from "@/lib/review/types";

const { reviews, claims, sources, drills, userSettings } = schema;

async function loadLive(userId: string, id: string) {
  const row = await db.query.reviews.findFirst({
    where: and(eq(reviews.id, id), eq(reviews.userId, userId)),
    with: {
      panel: true,
      claims: {
        orderBy: claims.position,
        with: {
          evidence: { orderBy: schema.evidence.position },
          opinions: true,
          dependsOn: true,
        },
      },
    },
  });
  if (!row) return null;
  const live: LiveReview = {
    revision: row.revision,
    status: row.status,
    progress: row.progress,
    error: row.error,
    title: row.title || "Reading your document",
    summary: row.summary,
    conclusion: row.conclusion,
    missing: row.missing,
    onePager: row.onePager,
    panel: row.panel.map(({ role, stance, overall }) => ({ role, stance, overall })),
    claims: row.claims.map((c) => ({
      id: c.id,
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
      dependsOn: c.dependsOn.map((d) => d.dependsOnId),
      evidence: c.evidence.map(({ id, sourceId, url, title, quote, startAt, endAt }) => ({
        id, sourceId, url, title, quote, startAt, endAt,
      })),
      opinions: c.opinions.map(({ role, concern, note }) => ({ role, concern, note })),
      gut: c.gut,
      revealed: c.revealedAt !== null,
      decision: c.decision,
      note: c.note,
    })),
  };
  return { row, live };
}

export async function getLiveReview(userId: string, id: string): Promise<LiveReview | null> {
  return (await loadLive(userId, id))?.live ?? null;
}

export async function getRevision(userId: string, id: string) {
  const [row] = await db
    .select({ revision: reviews.revision, status: reviews.status })
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.userId, userId)));
  return row ?? null;
}

export async function getReview(userId: string, id: string): Promise<ReviewDetail | null> {
  const loaded = await loadLive(userId, id);
  if (!loaded) return null;
  const { row, live } = loaded;
  const files = await db
    .select({ id: sources.id, name: sources.name, kind: sources.kind, content: sources.content })
    .from(sources)
    .where(eq(sources.reviewId, id))
    .orderBy(sources.position);
  return {
    ...live,
    id: row.id,
    mode: row.mode,
    author: row.author,
    brief: row.brief,
    content: row.content,
    contentHash: row.contentHash,
    contentKind: row.contentKind,
    wordCount: row.wordCount,
    isSample: row.isSample,
    budgetMinutes: row.budgetMinutes,
    activeSeconds: row.activeSeconds,
    signedAt: row.signedAt?.toISOString() ?? null,
    signedBy: row.signedBy,
    shareToken: row.shareToken,
    createdAt: row.createdAt.toISOString(),
    sources: files,
  };
}

export interface ReviewListItem {
  id: string;
  mode: ReviewMode;
  title: string;
  author: string | null;
  kind: string;
  status: ReviewStatus;
  isSample: boolean;
  signed: boolean;
  wordCount: number;
  createdAt: string;
  toCheck: number;
  decided: number;
  /** Priority of each claim in reading order, drawn as a small strip. */
  heat: number[];
}

export async function listReviews(userId: string): Promise<ReviewListItem[]> {
  const rows = await db.query.reviews.findMany({
    where: eq(reviews.userId, userId),
    orderBy: desc(reviews.createdAt),
    limit: 200,
    columns: { content: false, onePager: false, receipt: false },
    with: {
      claims: {
        orderBy: claims.position,
        columns: {
          id: true, position: true, stakes: true, verifiability: true, verdict: true,
          concern: true, disagreement: true, quote: true, decision: true,
        },
        with: { dependsOn: true },
      },
    },
  });
  return rows.map((r) => {
    const scores = scoreClaims(
      r.claims.map((c) => ({ ...c, evidence: [], dependsOn: c.dependsOn.map((d) => d.dependsOnId) })),
    );
    const heat = r.claims.map((c) => scores.get(c.id)!.priority);
    return {
      id: r.id,
      mode: r.mode,
      title: r.title || "Reading your document",
      author: r.author,
      kind: r.contentKind,
      status: r.status,
      isSample: r.isSample,
      signed: r.signedAt !== null,
      wordCount: r.wordCount,
      createdAt: r.createdAt.toISOString(),
      toCheck: heat.filter((h) => h >= WORTH_CHECKING).length,
      decided: r.claims.filter((c) => c.decision && c.decision !== "skipped").length,
      heat,
    };
  });
}

export interface Habits {
  signed: number;
  claimsChecked: number;
  /** Share of gut calls that matched the evidence, or null with too few to say. */
  gutAccuracy: number | null;
  gutCount: number;
  catchRate: number | null;
}

export async function getHabits(userId: string): Promise<Habits> {
  const [signed] = await db
    .select({ n: count() })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), isNotNull(reviews.signedAt)));
  const decided = await db
    .select({ gut: claims.gut, verdict: claims.verdict, decision: claims.decision })
    .from(claims)
    .innerJoin(reviews, eq(claims.reviewId, reviews.id))
    .where(and(eq(reviews.userId, userId), isNotNull(claims.revealedAt)));
  const calls = decided.filter(
    (c) => (c.gut === "holds" || c.gut === "doubt") && c.verdict !== "unverified" && c.verdict !== "pending",
  );
  const right = calls.filter((c) => (c.gut === "holds") === (c.verdict === "supported")).length;
  const runs = await db
    .select({ caught: drills.caught, plants: sql<number>`jsonb_array_length(${drills.plants})` })
    .from(drills)
    .where(and(eq(drills.userId, userId), isNotNull(drills.submittedAt)));
  const planted = runs.reduce((sum, r) => sum + Number(r.plants), 0);
  return {
    signed: signed.n,
    claimsChecked: decided.filter((c) => c.decision && c.decision !== "skipped").length,
    gutAccuracy: calls.length >= 5 ? right / calls.length : null,
    gutCount: calls.length,
    catchRate: planted ? runs.reduce((sum, r) => sum + (r.caught ?? 0), 0) / planted : null,
  };
}

export async function getSettings(userId: string) {
  const row = await db.query.userSettings.findFirst({ where: eq(userSettings.userId, userId) });
  return {
    commitFirst: row?.commitFirst ?? true,
    defaultMinutes: row?.defaultMinutes ?? 10,
    webChecks: row?.webChecks ?? true,
    keyHint: row?.apiKeyCipher ? (row.apiKeyHint ?? "saved") : null,
  };
}
export type Settings = Awaited<ReturnType<typeof getSettings>>;

export async function reviewsStartedToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: count() })
    .from(reviews)
    .where(
      and(eq(reviews.userId, userId), eq(reviews.isSample, false), gte(reviews.createdAt, since)),
    );
  return row.n;
}

export async function getSharedReceipt(token: string): Promise<ReceiptSnapshot | null> {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const [row] = await db
    .select({ receipt: reviews.receipt })
    .from(reviews)
    .where(eq(reviews.shareToken, token));
  return row?.receipt ?? null;
}

export async function getReceipt(userId: string, id: string) {
  const [row] = await db
    .select({ receipt: reviews.receipt, shareToken: reviews.shareToken, title: reviews.title })
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.userId, userId)));
  return row ?? null;
}

export async function listDrills(userId: string) {
  const rows = await db
    .select()
    .from(drills)
    .where(eq(drills.userId, userId))
    .orderBy(desc(drills.createdAt))
    .limit(50);
  return rows.map((d) => ({
    id: d.id,
    title: d.title,
    planted: d.plants.length,
    caught: d.caught,
    falseAlarms: d.falseAlarms,
    seconds: d.seconds,
    finished: d.submittedAt !== null,
    createdAt: d.createdAt.toISOString(),
  }));
}
export type DrillListItem = Awaited<ReturnType<typeof listDrills>>[number];

/** The answers stay on the server until the attempt has been handed in. */
export async function getDrill(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(drills)
    .where(and(eq(drills.id, id), eq(drills.userId, userId)));
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    planted: row.plants.length,
    result:
      row.submittedAt === null
        ? null
        : {
            plants: row.plants,
            flags: row.flags ?? [],
            caught: row.caught ?? 0,
            falseAlarms: row.falseAlarms ?? 0,
            seconds: row.seconds ?? 0,
          },
  };
}
export type DrillDetail = NonNullable<Awaited<ReturnType<typeof getDrill>>>;
