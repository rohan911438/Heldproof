import Link from "next/link";
import type { Agency } from "@/server/auth";
import { PLANS } from "@/lib/billing/plans";

function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

export function TrialBadge({ agency }: { agency: Agency }) {
  const plan = PLANS[agency.plan];
  if (agency.plan_status === "trialing" && agency.trial_ends_at) {
    const days = daysUntil(agency.trial_ends_at);
    return (
      <Link href="/app/settings/billing" className="block rounded-lg border bg-surface p-3 text-sm hover:bg-muted">
        <p className="font-medium">{plan.name} trial</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {days > 0 ? `${days} day${days === 1 ? "" : "s"} left · Choose a plan` : "Trial ended · Choose a plan"}
        </p>
      </Link>
    );
  }
  if (agency.plan_status === "past_due") {
    return (
      <Link href="/app/settings/billing" className="block rounded-lg border border-status-warning/40 bg-status-warning/5 p-3 text-sm">
        <p className="font-medium text-status-warning">Payment failed</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Update your card to keep full access</p>
      </Link>
    );
  }
  return (
    <Link href="/app/settings/billing" className="block px-2 text-xs text-muted-foreground hover:text-foreground">
      {plan.name} plan
    </Link>
  );
}
