"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { Checklist } from "@/server/onboarding";
import { dismissChecklist } from "./dashboard-actions";
import { DemoDataButton } from "./demo-button";

export function OnboardingChecklist({ checklist, setupCallUrl }: { checklist: Checklist; setupCallUrl?: string }) {
  const [pending, startTransition] = useTransition();
  const pct = Math.round((checklist.completed / checklist.total) * 100);
  const next = checklist.steps.find((s) => !s.done && !s.optional);

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">Get set up</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {checklist.completed} of {checklist.total} done. Most agencies finish in under 15 minutes.
          </p>
        </div>
        <button
          aria-label="Hide checklist"
          disabled={pending}
          onClick={() => startTransition(() => dismissChecklist())}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="h-1 bg-muted">
        <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ol className="grid gap-px bg-border sm:grid-cols-2">
        {checklist.steps.map((s) => (
          <li key={s.id} className="bg-surface">
            {s.id === "demo" && !s.done ? (
              <div className="flex items-center gap-3 px-5 py-3">
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] text-muted-foreground" />
                <span className="flex-1 text-sm">
                  {s.label} <span className="text-xs text-muted-foreground">(optional)</span>
                </span>
                <DemoDataButton variant="secondary" label="Load demo" />
              </div>
            ) : (
              <Link href={s.href} className={cn("group flex items-center gap-3 px-5 py-3 hover:bg-muted/50", s === next && "bg-accent-soft/40")}>
                <span
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded-full border",
                    s.done && "border-accent bg-accent text-accent-foreground",
                  )}
                >
                  {s.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
                </span>
                <span className={cn("flex-1 text-sm", s.done && "text-muted-foreground line-through")}>{s.label}</span>
                {!s.done && s.minutes > 0 && <span className="font-mono text-xs text-muted-foreground">~{s.minutes} min</span>}
                {!s.done && <ChevronRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {setupCallUrl && (
        <div className="border-t px-5 py-3 text-[13px] text-muted-foreground">
          Prefer a hand? <a href={setupCallUrl} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">Book a free setup call</a>, and we&apos;ll set it up with you within 24 hours.
        </div>
      )}
    </Card>
  );
}
