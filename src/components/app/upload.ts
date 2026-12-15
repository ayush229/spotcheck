"use client";

export interface ReadFile {
  name: string;
  kind: string;
  content: string;
}

/** Photos from a phone are far larger than needed to read text, so shrink them first. */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(png|jpeg|webp|heic|heif)$/.test(file.type) || file.size < 1_200_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export async function readFile(file: File): Promise<ReadFile> {
  const body = new FormData();
  body.set("file", await shrink(file));
  let response: Response;
  try {
    response = await fetch("/api/extract", { method: "POST", body });
  } catch {
    throw new Error("The upload was interrupted. Check your connection, then try again.");
  }
  const data = (await response.json().catch(() => null)) as (ReadFile & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(data?.error ?? `We couldn’t read ${file.name}.`);
  return data;
}
