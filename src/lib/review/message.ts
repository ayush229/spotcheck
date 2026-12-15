import type { Claim } from "./types";

type Asked = Pick<Claim, "quote" | "verdict" | "note" | "evidence" | "checkHint" | "finding">;

const cited = (s: string) => trim(s).replace(/[.;:,]$/, "");
const trim = (s: string, max = 180) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

/** The question a claim raises, phrased for the person who wrote it. */
export function questionFor(claim: Asked): string {
  if (claim.note.trim()) return claim.note.trim();
  const source = claim.evidence[0];
  switch (claim.verdict) {
    case "contradicted":
      return source
        ? `${source.title} says “${cited(source.quote)}”. Which one is right?`
        : "The sources say something different. Which one is right?";
    case "partial":
      return source
        ? `${source.title} only partly backs this: “${cited(source.quote)}”. Can you adjust it or add the missing condition?`
        : "The sources only partly back this. Can you adjust it or add the missing condition?";
    case "supported":
      return "Can you confirm this still holds?";
    default:
      return "Where does this come from? Please link the source or take it out.";
  }
}

export function draftMessage(input: {
  title: string;
  author: string | null;
  sender: string;
  claims: Asked[];
}): { subject: string; body: string } {
  const { title, author, sender, claims } = input;
  const count = claims.length;
  const items = claims
    .map((claim, i) => `${i + 1}. “${trim(claim.quote)}”\n   ${questionFor(claim)}`)
    .join("\n\n");
  return {
    subject: `${count === 1 ? "One question" : `${count} questions`} on “${title}”`,
    body: `Hi${author ? ` ${author.split(" ")[0]}` : ""},\n\nI’ve been through “${title}”. Before I can sign off, I need your help with ${
      count === 1 ? "one point" : `${count} points`
    }:\n\n${items}\n\nOnce ${
      count === 1 ? "this is" : "these are"
    } settled, I’ll finish the review.\n\nThanks,\n${sender}`,
  };
}
