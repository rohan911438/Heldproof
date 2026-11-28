"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { generateWeekAction, sendAllApproved } from "./actions";

export function GenerateWeekButton({ week, hasMissing }: { week: string; hasMissing: boolean }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant={hasMissing ? "primary" : "secondary"}
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const id = toast.loading("Writing drafts from your numbers…");
          const r = await generateWeekAction(week);
          toast.dismiss(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
          router.refresh();
        })
      }
    >
      <Sparkles className="size-4" aria-hidden /> {hasMissing ? "Draft reports" : "Draft missing"}
    </Button>
  );
}

export function SendAllButton({
  week,
  ids,
  needsReview,
}: {
  week: string;
  ids: string[];
  needsReview: number;
}) {
  return (
    <ConfirmDialog
      title={`Approve and send ${ids.length} report${ids.length === 1 ? "" : "s"}?`}
      description={
        needsReview
          ? `${needsReview} draft${needsReview === 1 ? " is" : "s are"} flagged for review. Open ${needsReview === 1 ? "it" : "them"} first if you haven't. Each client's portal users get an email and the report appears in their portal.`
          : "Each client's portal users get an email and the report appears in their portal."
      }
      actionLabel="Approve and send"
      trigger={
        <Button>
          <Send className="size-4" aria-hidden /> Approve and send all
        </Button>
      }
      onConfirm={async () => {
        const r = await sendAllApproved(week, ids);
        if (r.ok) toast.success(r.message);
        else toast.error(r.error);
      }}
    />
  );
}
