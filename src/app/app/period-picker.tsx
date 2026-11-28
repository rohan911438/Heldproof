"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";

export function PeriodPicker({ value }: { value: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  return (
    <div role="radiogroup" aria-label="Period" className={cn("inline-flex rounded-md border bg-surface p-0.5", pending && "opacity-70")}>
      {[7, 30, 90].map((d) => (
        <button
          key={d}
          role="radio"
          aria-checked={value === d}
          onClick={() => {
            const next = new URLSearchParams(params.toString());
            next.set("days", String(d));
            next.delete("welcome");
            startTransition(() => router.push(`${pathname}?${next}`, { scroll: false }));
          }}
          className={cn("rounded px-2.5 py-1 font-mono text-xs text-muted-foreground", value === d && "bg-muted font-medium text-foreground")}
        >
          {d}d
        </button>
      ))}
    </div>
  );
}
