"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ReportMarkdown } from "@/components/report-markdown";
import { Card, CardContent } from "@/components/ui/primitives";
import { regenerateReport, saveReport, sendReport } from "../actions";

export function ReportEditor({
  id,
  markdown,
  status,
  canSend,
}: {
  id: string;
  markdown: string;
  status: "draft" | "approved" | "sent";
  canSend: boolean;
}) {
  const [text, setText] = useState(markdown);
  const [tab, setTab] = useState<"edit" | "preview">(status === "sent" ? "preview" : "edit");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const dirty = text !== markdown;
  const locked = status === "sent";

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });

  return (
    <Card>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex gap-1" role="tablist">
          {(["edit", "preview"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              disabled={t === "edit" && locked}
              onClick={() => setTab(t)}
              className={`rounded-md px-2.5 py-1 text-sm capitalize ${tab === t ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground"} disabled:opacity-40`}
            >
              {t}
            </button>
          ))}
        </div>
        {!locked && (
          <Button
            size="sm"
            variant="ghost"
            loading={pending}
            onClick={() => run(() => regenerateReport(id))}
            disabled={dirty}
            title={dirty ? "Save or discard your edits first" : undefined}
          >
            <RefreshCw className="size-3.5" aria-hidden /> Regenerate
          </Button>
        )}
      </div>
      <CardContent className="pt-4">
        {tab === "edit" && !locked ? (
          <textarea
            aria-label="Report text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={18}
            className="bg-surface focus-visible:ring-accent/40 w-full resize-y rounded-md border p-3 font-mono text-[13px] leading-relaxed focus:outline-none focus-visible:ring-2"
          />
        ) : (
          <ReportMarkdown md={text} />
        )}
        {tab === "edit" && !locked && (
          <p className="text-muted-foreground mt-1.5 text-xs">
            # headline · **bold** · - bullet points
          </p>
        )}
        {!locked && (
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {dirty && (
              <>
                <Button variant="ghost" onClick={() => setText(markdown)} disabled={pending}>
                  Discard
                </Button>
                <Button
                  variant="secondary"
                  loading={pending}
                  onClick={() => run(() => saveReport(id, text))}
                >
                  <Save className="size-4" aria-hidden /> Save
                </Button>
              </>
            )}
            {canSend && (
              <ConfirmDialog
                title="Approve and send this report?"
                description="The client's portal users get it by email, and it appears in their portal. You can't edit it after sending."
                actionLabel="Approve and send"
                trigger={
                  <Button
                    disabled={dirty || pending}
                    title={dirty ? "Save your edits first" : undefined}
                  >
                    <Send className="size-4" aria-hidden /> Approve and send
                  </Button>
                }
                onConfirm={async () => {
                  const r = await sendReport(id);
                  if (r.ok) toast.success(r.message);
                  else toast.error(r.error);
                  router.refresh();
                }}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
