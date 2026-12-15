export type ReviewMode = "review" | "preflight";
export type ReviewStatus = "queued" | "running" | "ready" | "failed";
export type ClaimKind = "number" | "fact" | "commitment" | "recommendation" | "inference";
export type Verdict =
  | "pending"
  | "supported"
  | "partial"
  | "contradicted"
  | "unsupported"
  | "unverified";
export type GutVerdict = "holds" | "doubt" | "unsure";
export type Decision = "verified" | "question" | "skipped";
export type PanelRole = "checker" | "executive" | "adversary";
export type PanelStance = "accept" | "revise" | "reject";

export interface Step {
  state: "waiting" | "active" | "done" | "skipped";
  done: number;
  total: number;
}

export interface Progress {
  read: Step;
  ground: Step;
  panel: Step;
  finish: Step;
}

export const emptyProgress = (): Progress => ({
  read: { state: "waiting", done: 0, total: 1 },
  ground: { state: "waiting", done: 0, total: 0 },
  panel: { state: "waiting", done: 0, total: 3 },
  finish: { state: "waiting", done: 0, total: 1 },
});

export interface Evidence {
  id: string;
  sourceId: string | null;
  url: string | null;
  title: string;
  quote: string;
  startAt: number | null;
  endAt: number | null;
}

export interface Opinion {
  role: PanelRole;
  concern: number;
  note: string;
}

export interface Claim {
  id: string;
  position: number;
  kind: ClaimKind;
  statement: string;
  quote: string;
  startAt: number | null;
  endAt: number | null;
  stakes: number;
  stakesReason: string;
  verifiability: number;
  checkHint: string;
  verdict: Verdict;
  finding: string;
  concern: number;
  disagreement: number;
  dependsOn: string[];
  evidence: Evidence[];
  opinions: Opinion[];
  gut: GutVerdict | null;
  revealed: boolean;
  decision: Decision | null;
  note: string;
}

export interface PanelReview {
  role: PanelRole;
  stance: PanelStance;
  overall: string;
}

export interface SourceRef {
  id: string;
  name: string;
  kind: string;
  content: string;
}

/** The part of a review that changes while it is being analysed or worked on. */
export interface LiveReview {
  revision: number;
  status: ReviewStatus;
  progress: Progress;
  error: string | null;
  title: string;
  summary: string | null;
  conclusion: string | null;
  missing: string[];
  onePager: string | null;
  claims: Claim[];
  panel: PanelReview[];
}

export interface ReviewDetail extends LiveReview {
  id: string;
  mode: ReviewMode;
  author: string | null;
  brief: string;
  content: string;
  contentHash: string;
  contentKind: string;
  wordCount: number;
  isSample: boolean;
  budgetMinutes: number;
  activeSeconds: number;
  signedAt: string | null;
  signedBy: string | null;
  shareToken: string | null;
  createdAt: string;
  sources: SourceRef[];
}

export interface ReceiptItem {
  statement: string;
  quote: string;
  stakes: number;
  verdict: Verdict;
  decision: Decision | null;
  note: string;
  evidence: { title: string; quote: string; url: string | null }[];
}

export interface ReceiptSnapshot {
  title: string;
  author: string | null;
  contentHash: string;
  wordCount: number;
  signedBy: string;
  signedAt: string;
  activeSeconds: number;
  budgetMinutes: number;
  sources: string[];
  items: ReceiptItem[];
}

export interface DrillPlant {
  start: number;
  end: number;
  altered: string;
  original: string;
  why: string;
}

export interface DrillFlagResult {
  start: number;
  end: number;
  hit: boolean;
}
