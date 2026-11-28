"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { removeDemoAction } from "../../demo-actions";

export function RemoveDemoButton() {
  return (
    <ConfirmDialog
      title="Remove demo data?"
      description="All demo clients, meetings, evidence and disputes are deleted. Your real data isn't touched."
      actionLabel="Remove demo data"
      trigger={<Button variant="secondary">Remove demo data</Button>}
      onConfirm={async () => {
        const r = await removeDemoAction();
        if (r.ok) toast.success(r.message);
        else toast.error(r.error);
      }}
    />
  );
}
