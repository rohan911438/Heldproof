"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const MESSAGES = {
  firstVerified: { title: "Your first client-verified meeting", body: "That meeting is now proof both sides agree on. This is what invoices get built from." },
  firstInvoice: { title: "Your first evidence-backed invoice", body: "Every line links to its proof, so there's nothing left to argue about." },
} as const;

/**
 * Celebrates real milestones once per agency per browser. Subtle by design: a toast, no confetti
 * physics, nothing for reduced-motion users to opt out of. Storage failures just skip the toast.
 */
export function Celebrate({ agencyId, milestones }: { agencyId: string; milestones: { firstVerified: boolean; firstInvoice: boolean } }) {
  useEffect(() => {
    for (const key of ["firstVerified", "firstInvoice"] as const) {
      if (!milestones[key]) continue;
      const storageKey = `hp-celebrated:${agencyId}:${key}`;
      try {
        if (localStorage.getItem(storageKey)) continue;
        localStorage.setItem(storageKey, "1");
      } catch {
        continue;
      }
      const m = MESSAGES[key];
      toast.success(m.title, { description: m.body, duration: 8000 });
    }
  }, [agencyId, milestones]);
  return null;
}
