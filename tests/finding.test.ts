import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { toFinding } from "@/lib/ai/tasks";
import { open, seal } from "@/lib/crypto";

type Block = Anthropic.Beta.BetaTextBlock;
const block = (text: string, quote?: string): Block => ({
  type: "text",
  text,
  citations: quote
    ? [{ type: "char_location", cited_text: quote, document_index: 0, document_title: "Ledger", start_char_index: 0, end_char_index: quote.length, file_id: null }]
    : null,
});

describe("reading a verdict", () => {
  it("keeps a verdict that cites its source", () => {
    const f = toFinding([block("VERDICT: CONTRADICTED\n"), block("The ledger shows $84,100.", "Diesel | $84,100")]);
    expect(f.verdict).toBe("contradicted");
    expect(f.finding).toBe("The ledger shows $84,100.");
    expect(f.evidence).toHaveLength(1);
  });
  it("won't accept support without a citation", () => {
    expect(toFinding([block("VERDICT: SUPPORTED\nSeems right.")]).verdict).toBe("unverified");
  });
  it("uses the last verdict and copes with bold text", () => {
    expect(toFinding([block("VERDICT: SUPPORTED? Wait.\n**VERDICT: NOT_FOUND**\nNothing there.")]).verdict).toBe("unsupported");
  });
  it("treats an answer with no verdict as unverified", () => {
    expect(toFinding([block("I'm not sure.")]).verdict).toBe("unverified");
  });
});

describe("stored keys", () => {
  it("open only for the person they were saved for", () => {
    const sealed = seal("sk-ant-secret", "user-1");
    expect(sealed).not.toContain("secret");
    expect(open(sealed, "user-1")).toBe("sk-ant-secret");
    expect(open(sealed, "user-2")).toBeNull();
    expect(open(`${sealed.slice(0, -2)}xx`, "user-1")).toBeNull();
  });
});
