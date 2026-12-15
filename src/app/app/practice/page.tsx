import type { Metadata } from "next";
import { PracticeHome } from "@/components/app/practice-home";
import { hasClaude } from "@/lib/ai/client";
import { countWords } from "@/lib/limits";
import { PRACTICE_DOCS } from "@/lib/practice/docs";
import { listDrills } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage() {
  const viewer = await requireViewer();
  const [drills, connected] = await Promise.all([listDrills(viewer.id), hasClaude(viewer.id)]);
  const docs = PRACTICE_DOCS.map(({ slug, title, kind, content }) => ({
    slug,
    title,
    kind,
    words: countWords(content),
  }));
  return <PracticeHome docs={docs} drills={drills} connected={connected} />;
}
