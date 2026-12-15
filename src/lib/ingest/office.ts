import { strFromU8, unzipSync } from "fflate";

const MAX_UNPACKED = 80 * 1024 * 1024;

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
};
export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });

/** Unpacks only the parts we read, and refuses archives that expand to an absurd size. */
function unzip(bytes: Uint8Array, wanted: RegExp): Map<string, string> {
  let total = 0;
  const files = unzipSync(bytes, {
    filter: (file) => {
      if (!wanted.test(file.name)) return false;
      total += file.originalSize;
      if (total > MAX_UNPACKED) throw new Error("archive too large");
      return true;
    },
  });
  return new Map(Object.entries(files).map(([name, data]) => [name, strFromU8(data)]));
}

const numberIn = (name: string) => Number(/(\d+)\.xml$/.exec(name)?.[1] ?? 0);

export function readSlides(bytes: Uint8Array): string {
  const parts = unzip(bytes, /^ppt\/(slides|notesSlides)\/[^/]+\.xml$/);
  const textOf = (xml: string) =>
    [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
      .map((p) =>
        decode([...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((t) => t[1]).join("")).trim(),
      )
      .filter(Boolean);
  return [...parts.keys()]
    .filter((name) => name.startsWith("ppt/slides/"))
    .sort((a, b) => numberIn(a) - numberIn(b))
    .map((name) => {
      const [title = "Untitled slide", ...rest] = textOf(parts.get(name)!);
      return [`## ${title}`, ...rest].join("\n\n");
    })
    .join("\n\n");
}

export function readSheets(bytes: Uint8Array): string {
  const parts = unzip(bytes, /^xl\/(workbook\.xml|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/);
  const strings = [...(parts.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(
    (m) => decode([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  const names = [...(parts.get("xl/workbook.xml") ?? "").matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map(
    (m) => decode(m[1]),
  );

  // Dates are stored as day numbers, so the cell’s style decides how to show them.
  const styles = parts.get("xl/styles.xml") ?? "";
  const custom = new Map(
    [...styles.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)].map((m) => [
      Number(m[1]),
      m[2],
    ]),
  );
  const formats = [
    ...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? "").matchAll(/<xf\b[^>]*numFmtId="(\d+)"/g),
  ].map((m) => Number(m[1]));
  const show = (value: string, style: number) => {
    const format = formats[style] ?? 0;
    const code = custom.get(format)?.replace(/"[^"]*"|\[[^\]]*\]/g, "") ?? "";
    const n = Number(value);
    if (!Number.isFinite(n)) return value;
    if ((format >= 14 && format <= 17) || format === 22 || /[yd]/i.test(code)) {
      return new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);
    }
    if (format === 9 || format === 10 || code.includes("%")) return `${+(n * 100).toFixed(2)}%`;
    return String(+n.toPrecision(12));
  };

  return [...parts.keys()]
    .filter((name) => name.startsWith("xl/worksheets/"))
    .sort((a, b) => numberIn(a) - numberIn(b))
    .map((name, i) => {
      const rows = [...parts.get(name)!.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((row) =>
        [...row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)]
          .map(([, attrs, body = ""]) => {
            const type = /\bt="(\w+)"/.exec(attrs)?.[1];
            const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
            if (type === "s") return strings[Number(value)] ?? "";
            if (type === "inlineStr") {
              return decode([...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(""));
            }
            if (value === undefined) return "";
            if (type === "str" || type === "e") return decode(value);
            if (type === "b") return value === "1" ? "TRUE" : "FALSE";
            return show(value, Number(/\bs="(\d+)"/.exec(attrs)?.[1] ?? 0));
          })
          .map((cell) => cell.replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join(" | "),
      );
      const body = rows.filter(Boolean).join("\n");
      return body ? `## ${names[i] ?? `Sheet ${i + 1}`}\n\n${body}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function readHtml(html: string): string {
  return decode(
    html
      .replace(/<(script|style|head|noscript|template)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<h1\b[^>]*>/gi, "\n\n# ")
      .replace(/<h[2-6]\b[^>]*>/gi, "\n\n## ")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<\/t[dh]>\s*<t[dh]\b[^>]*>/gi, " | ")
      .replace(/<(\/p|\/h[1-6]|\/tr|br\s*\/?|\/div|\/ul|\/ol|\/table)>/gi, "\n")
      .replace(/<p\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n");
}
