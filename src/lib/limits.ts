export const LIMITS = {
  documentChars: 120_000,
  sourceChars: 200_000,
  totalSourceChars: 600_000,
  sources: 10,
  fileBytes: 15 * 1024 * 1024,
  imageBytes: 5 * 1024 * 1024,
  practiceMinWords: 120,
  practiceChars: 30_000,
};

export const ACCEPT =
  ".pdf,.docx,.pptx,.xlsx,.csv,.txt,.md,.html,.eml,.png,.jpg,.jpeg,.webp";

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
