"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { setInvoiceStatus, voidInvoiceAction } from "../../actions";

export function InvoiceStatusActions({ id, status }: { id: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const router = useRouter();
  const mark = (s: "sent" | "paid") =>
    startTransition(async () => {
      const r = await setInvoiceStatus(id, s);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });
  return (
    <>
      {status === "draft" && (
        <Button loading={pending} onClick={() => mark("sent")}>
          Mark as sent
        </Button>
      )}
      {(status === "draft" || status === "sent") && (
        <Button variant="secondary" loading={pending} onClick={() => mark("paid")}>
          Mark as paid
        </Button>
      )}
      <ConfirmDialog
        title="Void this invoice?"
        description={
          <span className="grid gap-3">
            <span>
              The invoice stays on record as void and its meetings become billable again, so you can
              recreate it.
            </span>
            <Input
              aria-label="Reason"
              placeholder="Reason (required)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </span>
        }
        actionLabel="Void invoice"
        danger
        trigger={<Button variant="ghost">Void invoice</Button>}
        onConfirm={async () => {
          const r = await voidInvoiceAction(id, reason);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
          router.refresh();
        }}
      />
    </>
  );
}

export function CopyLink({ url, disabled }: { url: string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <Input
        readOnly
        value={url}
        aria-label="Evidence link"
        className="h-8 font-mono text-xs"
        onFocus={(e) => e.currentTarget.select()}
        disabled={disabled}
      />
      <Button
        size="sm"
        variant="secondary"
        disabled={disabled}
        aria-label="Copy link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            toast.error("Couldn't copy. Select the link and copy it manually.");
          }
        }}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </Button>
    </div>
  );
}
