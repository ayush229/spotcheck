import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Drill } from "@/components/app/drill";
import { getDrill } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Practice" };

export default async function DrillPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const drill = await getDrill(viewer.id, (await params).id);
  if (!drill) notFound();
  return <Drill key={drill.id} drill={drill} />;
}
