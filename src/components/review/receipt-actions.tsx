"use client";
import { ArrowLeft, Link2, Printer, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { reopenReview, shareReceipt } from "@/lib/server/actions";

export function ReceiptActions({
  reviewId, shareToken,
}: {
  reviewId: string;
  shareToken: string | null;
}) {
  const router = useRouter();
  const [token, setToken] = useState(shareToken);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = async (on: boolean) => {
    setBusy(true);
    const result = await shareReceipt(reviewId, on);
    setBusy(false);
    if (result.ok) setToken(result.data.token);
    else toast.error(result.error);
  };

  const copy = async () => {
    const url = `${location.origin}/receipt/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error(`Copy this link: ${url}`);
    }
  };

  return (
    <div className="no-print mb-5 flex items-center gap-2">
      <Button asChild variant="ghost" size="icon" className="-ml-2">
        <Link href={`/app/reviews/${reviewId}`} aria-label="Back to the review">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
      </Button>
      <span className="grow" />
      <Button
        variant="ghost"
        onClick={async () => {
          const result = await reopenReview(reviewId);
          if (result.ok) router.push(`/app/reviews/${reviewId}`);
          else toast.error(result.error);
        }}
      >
        <RotateCcw className="size-4.5" aria-hidden /> Reopen
      </Button>
      <Button variant="glass" onClick={() => window.print()} aria-label="Print or save as PDF">
        <Printer className="size-4.5" aria-hidden /> <span className="max-sm:hidden">Print or save</span>
      </Button>
      <Button onClick={() => setSharing(true)}>
        <Link2 className="size-4.5" aria-hidden /> Share
      </Button>
      <Dialog
        open={sharing}
        onOpenChange={setSharing}
        title="Share this receipt"
        description="Anyone with the link can see the receipt, including quotes from your sources. They can’t see the full document."
      >
        <div className="mt-6 flex items-center justify-between gap-4">
          <label htmlFor="share" className="font-medium">
            Link is {token ? "on" : "off"}
          </label>
          <Switch id="share" checked={token !== null} onCheckedChange={toggle} disabled={busy} />
        </div>
        {token && (
          <Button className="mt-5 w-full" onClick={copy}>
            Copy link
          </Button>
        )}
      </Dialog>
    </div>
  );
}
