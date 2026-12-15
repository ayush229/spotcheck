import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Receipt } from "@/components/review/receipt";
import { ReceiptActions } from "@/components/review/receipt-actions";
import { getReceipt } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Review receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const { id } = await params;
  const row = await getReceipt(viewer.id, id);
  if (!row) notFound();
  if (!row.receipt) redirect(`/app/reviews/${id}`);
  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-20 sm:px-6">
      <ReceiptActions reviewId={id} shareToken={row.shareToken} />
      <Receipt data={row.receipt} />
    </main>
  );
}
