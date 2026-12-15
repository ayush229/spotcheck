import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  ClaimKind,
  Decision,
  DrillFlagResult,
  DrillPlant,
  GutVerdict,
  PanelRole,
  PanelStance,
  Progress,
  ReceiptSnapshot,
  ReviewMode,
  ReviewStatus,
  Verdict,
} from "@/lib/review/types";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const at = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => at("created_at").notNull().defaultNow();
const updated = () =>
  at("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ---------- identity ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: created(),
  updatedAt: updated(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: at("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: created(),
    updatedAt: updated(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: at("expires_at").notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  commitFirst: boolean("commit_first").notNull().default(true),
  defaultMinutes: integer("default_minutes").notNull().default(10),
  webChecks: boolean("web_checks").notNull().default(true),
  apiKeyCipher: text("api_key_cipher"),
  apiKeyHint: text("api_key_hint"),
  updatedAt: updated(),
});

/* ---------- reviews ---------- */

export const reviews = pgTable(
  "reviews",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mode: text("mode").$type<ReviewMode>().notNull().default("review"),
    title: text("title").notNull(),
    author: text("author"),
    brief: text("brief").notNull().default(""),
    content: text("content").notNull(),
    contentHash: text("content_hash").notNull(),
    contentKind: text("content_kind").notNull().default("text"),
    wordCount: integer("word_count").notNull(),
    webChecks: boolean("web_checks").notNull().default(false),
    isSample: boolean("is_sample").notNull().default(false),

    status: text("status").$type<ReviewStatus>().notNull().default("queued"),
    progress: jsonb("progress").$type<Progress>().notNull(),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    leaseUntil: at("lease_until"),
    revision: integer("revision").notNull().default(0),

    summary: text("summary"),
    conclusion: text("conclusion"),
    missing: jsonb("missing").$type<string[]>().notNull().default([]),
    onePager: text("one_pager"),

    budgetMinutes: integer("budget_minutes").notNull().default(10),
    activeSeconds: integer("active_seconds").notNull().default(0),
    signedAt: at("signed_at"),
    signedBy: text("signed_by"),
    receipt: jsonb("receipt").$type<ReceiptSnapshot>(),
    shareToken: text("share_token"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index("reviews_user_created_idx").on(t.userId, t.createdAt.desc()),
    index("reviews_lease_idx")
      .on(t.leaseUntil)
      .where(sql`${t.status} in ('queued','running')`),
    uniqueIndex("reviews_share_token_idx").on(t.shareToken),
  ],
);

export const sources = pgTable(
  "sources",
  {
    id: id(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("text"),
    content: text("content").notNull(),
    createdAt: created(),
  },
  (t) => [uniqueIndex("sources_review_position_idx").on(t.reviewId, t.position)],
);

export const claims = pgTable(
  "claims",
  {
    id: id(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: text("kind").$type<ClaimKind>().notNull(),
    statement: text("statement").notNull(),
    quote: text("quote").notNull(),
    startAt: integer("start_at"),
    endAt: integer("end_at"),
    stakes: integer("stakes").notNull(),
    stakesReason: text("stakes_reason").notNull().default(""),
    verifiability: integer("verifiability").notNull(),
    checkHint: text("check_hint").notNull().default(""),
    publicFact: boolean("public_fact").notNull().default(false),
    verdict: text("verdict").$type<Verdict>().notNull().default("pending"),
    finding: text("finding").notNull().default(""),
    concern: real("concern").notNull().default(0),
    disagreement: real("disagreement").notNull().default(0),
    gut: text("gut").$type<GutVerdict>(),
    revealedAt: at("revealed_at"),
    decision: text("decision").$type<Decision>(),
    note: text("note").notNull().default(""),
    decidedAt: at("decided_at"),
  },
  (t) => [uniqueIndex("claims_review_position_idx").on(t.reviewId, t.position)],
);

export const claimEdges = pgTable(
  "claim_edges",
  {
    claimId: text("claim_id")
      .notNull()
      .references(() => claims.id, { onDelete: "cascade" }),
    dependsOnId: text("depends_on_id")
      .notNull()
      .references(() => claims.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.claimId, t.dependsOnId] }),
    index("claim_edges_depends_idx").on(t.dependsOnId),
  ],
);

export const evidence = pgTable(
  "evidence",
  {
    id: id(),
    claimId: text("claim_id")
      .notNull()
      .references(() => claims.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    sourceId: text("source_id").references(() => sources.id, { onDelete: "cascade" }),
    url: text("url"),
    title: text("title").notNull(),
    quote: text("quote").notNull(),
    startAt: integer("start_at"),
    endAt: integer("end_at"),
  },
  (t) => [index("evidence_claim_idx").on(t.claimId)],
);

export const panelReviews = pgTable(
  "panel_reviews",
  {
    id: id(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    role: text("role").$type<PanelRole>().notNull(),
    stance: text("stance").$type<PanelStance>().notNull(),
    overall: text("overall").notNull(),
  },
  (t) => [uniqueIndex("panel_review_role_idx").on(t.reviewId, t.role)],
);

export const panelOpinions = pgTable(
  "panel_opinions",
  {
    claimId: text("claim_id")
      .notNull()
      .references(() => claims.id, { onDelete: "cascade" }),
    role: text("role").$type<PanelRole>().notNull(),
    concern: integer("concern").notNull(),
    note: text("note").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.claimId, t.role] })],
);

/* ---------- practice ---------- */

export const drills = pgTable(
  "drills",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    origin: text("origin").notNull(),
    content: text("content").notNull(),
    plants: jsonb("plants").$type<DrillPlant[]>().notNull(),
    flags: jsonb("flags").$type<DrillFlagResult[]>(),
    caught: integer("caught"),
    falseAlarms: integer("false_alarms"),
    seconds: integer("seconds"),
    submittedAt: at("submitted_at"),
    createdAt: created(),
  },
  (t) => [index("drills_user_created_idx").on(t.userId, t.createdAt.desc())],
);

/* ---------- operations ---------- */

export const usageEvents = pgTable(
  "usage_events",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reviewId: text("review_id").references(() => reviews.id, { onDelete: "set null" }),
    task: text("task").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    cachedTokens: integer("cached_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    createdAt: created(),
  },
  (t) => [index("usage_user_task_idx").on(t.userId, t.task, t.createdAt)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    subject: text("subject"),
    createdAt: created(),
  },
  (t) => [index("audit_user_idx").on(t.userId, t.createdAt)],
);

export const reviewRelations = relations(reviews, ({ many }) => ({
  claims: many(claims),
  sources: many(sources),
  panel: many(panelReviews),
}));
export const sourceRelations = relations(sources, ({ one }) => ({
  review: one(reviews, { fields: [sources.reviewId], references: [reviews.id] }),
}));
export const claimRelations = relations(claims, ({ one, many }) => ({
  review: one(reviews, { fields: [claims.reviewId], references: [reviews.id] }),
  evidence: many(evidence),
  opinions: many(panelOpinions),
  dependsOn: many(claimEdges, { relationName: "dependent" }),
}));
export const edgeRelations = relations(claimEdges, ({ one }) => ({
  claim: one(claims, {
    fields: [claimEdges.claimId],
    references: [claims.id],
    relationName: "dependent",
  }),
}));
export const evidenceRelations = relations(evidence, ({ one }) => ({
  claim: one(claims, { fields: [evidence.claimId], references: [claims.id] }),
}));
export const opinionRelations = relations(panelOpinions, ({ one }) => ({
  claim: one(claims, { fields: [panelOpinions.claimId], references: [claims.id] }),
}));
export const panelRelations = relations(panelReviews, ({ one }) => ({
  review: one(reviews, { fields: [panelReviews.reviewId], references: [reviews.id] }),
}));
