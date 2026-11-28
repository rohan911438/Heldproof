"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PlanId } from "@/lib/billing/plans";
import { startCheckout } from "./actions";

export function UpgradeButton({ plan, label }: { plan: Exclude<PlanId, "free">; label: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      className="mt-5 w-full"
      variant={plan === "growth" ? "primary" : "secondary"}
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await startCheckout(plan);
          if (res.ok) window.location.href = res.data.url;
          else toast.error(res.error);
        })
      }
    >
      {label}
    </Button>
  );
}
