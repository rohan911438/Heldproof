"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { FlaskConical, Sparkles } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { loadDemoAction, simulateActivityAction } from "./demo-actions";

export function DemoDataButton({ variant = "primary", label = "Explore with demo data" }: { variant?: ButtonProps["variant"]; label?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await loadDemoAction();
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
    >
      {!pending && <FlaskConical />}
      {pending ? "Loading demo data…" : label}
    </Button>
  );
}

export function SimulateActivityButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await simulateActivityAction();
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
    >
      {!pending && <Sparkles />} Simulate new activity
    </Button>
  );
}
