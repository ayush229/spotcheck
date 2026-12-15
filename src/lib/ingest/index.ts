import "server-only";
import { connect, UserFacingError } from "@/lib/ai/client";
import { transcribe } from "@/lib/ai/tasks";
import { LIMITS } from "@/lib/limits";
import { joinLines } from "./join-lines";
import { normalise } from "./normalise";
import { readHtml, readSheets, readSlides } from "./office";

export interface Extracted {
  name: string;
  kind: string;
  content: string;
}

const starts = (bytes: Uint8Array, ...signature: number[]) =>
  signature.every((b, i) => bytes[i] === b);

function imageType(bytes: Uint8Array) {
  if (starts(bytes, 0x89, 0x50, 0x4e, 0x47)) return "image/png" as const;
  if (starts(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg" as const;
  if (starts(bytes, 0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) {
    return "image/webp" as const;
  }
  return null;
}

const cleanName = (name: string) =>
  name.replace(/[\u0000-\u001f\\/]/g, " ").trim().slice(0, 120) || "Untitled";

/** Reads a file into plain text. The type comes from the contents, not just the file name. */
export async function extract(userId: string, file: File): Promise<Extracted> {
  const name = cleanName(file.name);
  if (file.size > LIMITS.fileBytes) throw new UserFacingError(`${name} is larger than 15 MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!bytes.length) throw new UserFacingError(`${name} is empty.`);
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const unreadable = new UserFacingError(
    `We couldn’t read ${name}. Save it again as PDF or Word, or paste the text.`,
  );

  let kind = "text";
  let content = "";
  const image = imageType(bytes);

  if (image) {
    if (bytes.length > LIMITS.imageBytes) throw new UserFacingError(`${name} is larger than 5 MB.`);
    const claude = await connect(userId);
    kind = "image";
    content = await transcribe(claude, { type: image, base64: Buffer.from(bytes).toString("base64") });
  } else if (starts(bytes, 0x25, 0x50, 0x44, 0x46)) {
    kind = "pdf";
    const base64 = Buffer.from(bytes).toString("base64"); // the PDF reader takes over the buffer
    try {
      content = await readPdf(bytes);
    } catch {
      throw unreadable;
    }
    if (content.replace(/\s/g, "").length < 80) {
      const claude = await connect(userId);
      content = await transcribe(claude, { type: "application/pdf", base64 });
    }
  } else if (starts(bytes, 0x50, 0x4b)) {
    try {
      if (extension === "docx") {
        kind = "doc";
        const { default: mammoth } = await import("mammoth");
        const { value } = await mammoth.convertToHtml(
          { buffer: Buffer.from(bytes) },
          { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
        );
        content = readHtml(value);
      } else if (extension === "pptx") {
        kind = "slides";
        content = readSlides(bytes);
      } else if (extension === "xlsx") {
        kind = "sheet";
        content = readSheets(bytes);
      } else {
        throw unreadable;
      }
    } catch {
      throw unreadable;
    }
  } else {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1252").decode(bytes);
    }
    if (text.includes("\u0000")) throw unreadable;
    if (extension === "csv") {
      kind = "sheet";
      content = readCsv(text);
    } else if (extension === "html" || extension === "htm") {
      content = readHtml(text);
    } else {
      if (extension === "eml") kind = "mail";
      content = text;
    }
  }

  content = normalise(content);
  if (!content) throw new UserFacingError(`There’s no readable text in ${name}.`);
  return { name, kind, content };
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: false });
  return joinLines(text.join("\n\n"));
}

function readCsv(text: string): string {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const separator = (text.split("\n", 1)[0].match(/;/g)?.length ?? 0) >
    (text.split("\n", 1)[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === separator) {
      rows.at(-1)!.push(cell);
      cell = "";
    } else if (c === "\n") {
      rows.at(-1)!.push(cell);
      cell = "";
      rows.push([]);
    } else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows
    .map((r) => r.map((c) => c.replace(/\s+/g, " ").trim()).join(" | "))
    .filter((r) => r.replace(/[|\s]/g, ""))
    .join("\n");
}
