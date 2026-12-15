import type { Metadata } from "next";
import { Composer } from "@/components/app/composer";
import { hasClaude } from "@/lib/ai/client";
import { getSettings } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "New review" };

export default async function NewReviewPage() {
  const viewer = await requireViewer();
  const [settings, connected] = await Promise.all([getSettings(viewer.id), hasClaude(viewer.id)]);
  return <Composer webChecks={settings.webChecks} minutes={settings.defaultMinutes} connected={connected} />;
}
