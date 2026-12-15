/** PDFs break lines at the page edge. Join the lines that belong to one paragraph. */
export function joinLines(text: string): string {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    const last = out.at(-1);
    const continues =
      last && line && !/[.!?:]["'”’)]?$/.test(last) && last.length > 55 && !/^([-•*]|\d+[.)])\s/.test(line);
    if (continues) {
      out[out.length - 1] = /[a-z]-$/.test(last) && /^[a-z]/.test(line) ? last.slice(0, -1) + line : `${last} ${line}`;
    } else out.push(line);
  }
  return out.join("\n");
}
