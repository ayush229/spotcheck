export interface Span {
  start: number;
  end: number;
}

const FOLD: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
  "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u00a0": " ", "\u202f": " ",
};

/** Lower-cases and collapses whitespace while remembering where each character came from. */
function fold(text: string) {
  const chars: string[] = [];
  const map: number[] = [];
  let gap = true;
  for (let i = 0; i < text.length; i++) {
    const raw = FOLD[text[i]] ?? text[i];
    if (/\s/.test(raw)) {
      if (!gap) {
        chars.push(" ");
        map.push(i);
      }
      gap = true;
      continue;
    }
    gap = false;
    const lower = raw.toLowerCase();
    chars.push(lower.length === 1 ? lower : raw);
    map.push(i);
  }
  return { text: chars.join(""), map };
}

export interface Locator {
  find(quote: string, from?: number): Span | null;
}

/**
 * Finds a quotation in a document. Models normalise quotes, dashes and line breaks,
 * so an exact search alone would miss passages that are really there.
 */
export function createLocator(document: string): Locator {
  const folded = fold(document);

  const toSpan = (at: number, length: number): Span => ({
    start: folded.map[at],
    end: folded.map[at + length - 1] + 1,
  });

  const search = (needle: string, from: number): Span | null => {
    if (!needle) return null;
    let at = folded.text.indexOf(needle, from);
    if (at < 0 && from > 0) at = folded.text.indexOf(needle);
    return at < 0 ? null : toSpan(at, needle.length);
  };

  return {
    find(quote, from = 0) {
      const needle = fold(quote).text.trim().replace(/^["']+|["']+$/g, "");
      if (needle.length < 3) return null;
      let start = 0;
      if (from > 0) {
        while (start < folded.map.length && folded.map[start] < from) start++;
      }
      const exact = search(needle, start) ?? search(needle.replace(/[.,;:]+$/, ""), start);
      if (exact) return exact;

      // Last resort: matching opening and closing words with a plausible distance between them.
      const words = needle.split(" ");
      if (words.length < 8) return null;
      const head = words.slice(0, 4).join(" ");
      const tail = words.slice(-4).join(" ").replace(/[.,;:]+$/, "");
      const a = folded.text.indexOf(head);
      if (a < 0) return null;
      const b = folded.text.indexOf(tail, a + head.length);
      if (b < 0) return null;
      const length = b + tail.length - a;
      return length <= needle.length * 1.4 ? toSpan(a, length) : null;
    },
  };
}
