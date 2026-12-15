/** Keeps headings, bullets and table rows, and removes the markup people don’t read. */
export function normalise(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[\u200b\u200c\u200d\ufeff\u2060]/g, "")
    .split("\n")
    .flatMap((raw) => {
      let line = raw.replace(/\t/g, " ").trimEnd();
      if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line)) return [];
      if (/^\s*\|.*\|\s*$/.test(line)) {
        line = line.trim().slice(1, -1).split("|").map((c) => c.trim()).join(" | ");
      }
      line = line
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, "$2")
        .replace(/(?<![\w*])\*(?=[^\s*])([^*]+?)(?<=[^\s*])\*(?![\w*])/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/^\s*>\s?/, "");
      return [line];
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
