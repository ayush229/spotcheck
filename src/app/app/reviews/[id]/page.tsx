import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Workspace } from "@/components/review/workspace";
import { getReceipt, getReview, getSettings } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const viewer = await requireViewer();
  const row = await getReceipt(viewer.id, (await params).id);
  return { title: row?.title || "Review" };
}

export default async function ReviewPage({ params }: Props) {
  const viewer = await requireViewer();
  const { id } = await params;
  const [review, settings] = await Promise.all([getReview(viewer.id, id), getSettings(viewer.id)]);
  if (!review) notFound();
  return (
    <Workspace
      key={review.id}
      review={review}
      commitFirst={settings.commitFirst}
      viewerName={viewer.name}
    />
  );
}
