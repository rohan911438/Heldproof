import type { Metadata } from "next";
import { Check } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { PLANS, PLAN_ORDER, effectivePlan, isReadOnly, limit } from "@/lib/billing/plans";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { UpgradeButton } from "./upgrade-button";

export const metadata: Metadata = { title: "Plan & billing" };

function daysLeft(iso: string | null) {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

const STATUS: Record<string, { label: string; tone: "verified" | "held" | "warning" | "neutral" }> =
  {
    trialing: { label: "Trial", tone: "held" },
    active: { label: "Active", tone: "verified" },
    past_due: { label: "Payment failed", tone: "warning" },
    canceled: { label: "Canceled", tone: "neutral" },
  };

export default async function BillingSettingsPage() {
  const { agency, role } = await requireAgency();
  const supabase = await createClient();
  const { count: activeClients } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("agency_id", agency.id)
    .eq("is_demo", false)
    .neq("status", "archived");
  const current = effectivePlan(agency);
  const plan = PLANS[current];
  const clientLimit = limit(agency, "clients");
  const used = activeClients ?? 0;
  const pct = Number.isFinite(clientLimit) ? Math.min(100, (used / clientLimit) * 100) : 8;
  const status = STATUS[agency.plan_status] ?? STATUS.active!;
  const canManage = role === "owner" || role === "admin";
  const trialDays = daysLeft(agency.trial_ends_at);

  return (
    <div className="grid gap-6">
      {isReadOnly(agency) && (
        <div
          role="alert"
          className="border-status-warning/40 bg-status-warning/5 text-status-warning rounded-lg border px-4 py-3 text-sm"
        >
          Your workspace is read-only because the last payment failed. Update your payment method to
          continue. Your data is safe.
        </div>
      )}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              {plan.name} plan <Badge tone={status.tone}>{status.label}</Badge>
            </CardTitle>
            <CardDescription>
              {agency.plan_status === "trialing" && agency.trial_ends_at
                ? trialDays > 0
                  ? `Your ${PLANS[agency.plan].name} trial ends ${formatDate(agency.trial_ends_at)} (${trialDays} day${trialDays === 1 ? "" : "s"} left). Then you move to Free unless you pick a plan.`
                  : "Your trial has ended. You're on the Free plan now; nothing was deleted."
                : agency.current_period_end
                  ? `${agency.plan_status === "canceled" ? "Access ends" : "Renews"} ${formatDate(agency.current_period_end)}.`
                  : plan.tagline}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline justify-between text-sm">
            <span>Active clients</span>
            <span className="font-mono">
              {used} / {Number.isFinite(clientLimit) ? clientLimit : "∞"}
            </span>
          </div>
          <div className="bg-muted mt-2 h-2 overflow-hidden rounded-full">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                pct >= 100 ? "bg-status-warning" : "bg-accent",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-muted-foreground mt-2 text-xs">
            Demo and archived clients don&apos;t count.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          const isCurrent = id === current;
          return (
            <div
              key={id}
              className={cn(
                "bg-surface flex flex-col rounded-xl border p-5",
                isCurrent && "border-accent ring-accent/30 ring-1",
              )}
            >
              <div className="flex items-center justify-between">
                <p className="font-medium">{p.name}</p>
                {isCurrent && <Badge tone="verified">Current</Badge>}
              </div>
              <p className="mt-2">
                <span className="font-mono text-2xl font-semibold">${p.priceMonthly}</span>
                <span className="text-muted-foreground text-sm">/mo</span>
              </p>
              <ul className="mt-4 grid flex-1 content-start gap-1.5 text-[13px]">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <Check className="text-accent mt-0.5 size-3.5 shrink-0" aria-hidden /> {h}
                  </li>
                ))}
              </ul>
              {canManage && !isCurrent && id !== "free" && (
                <UpgradeButton
                  plan={id}
                  label={
                    PLAN_ORDER.indexOf(id) > PLAN_ORDER.indexOf(current)
                      ? `Upgrade to ${p.name}`
                      : `Switch to ${p.name}`
                  }
                />
              )}
            </div>
          );
        })}
      </div>
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          Only the owner or an admin can change the plan.
        </p>
      )}
    </div>
  );
}
