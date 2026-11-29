import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CircleCheck, Info, LayoutDashboard } from "lucide-react";
import { StatCard } from "@/components/ledger";
import { LEDGER_HELP } from "@/lib/ledger/help";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { pctChange, pointChange, type PeriodDays } from "@/lib/metrics";
import { cn, formatMoney, formatNumber, formatPercent } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { getDashboard } from "@/server/queries/dashboard";
import { getChecklist } from "@/server/onboarding";
import { Celebrate } from "./celebrate";
import { ActivityChart, FunnelBars } from "./charts";
import { OnboardingChecklist } from "./checklist";
import { DemoDataButton, SimulateActivityButton } from "./demo-button";
import { PeriodPicker } from "./period-picker";

export const metadata: Metadata = { title: "Dashboard" };

const HEALTH = {
  good: { label: "Healthy", cls: "bg-status-verified" },
  watch: { label: "Watch", cls: "bg-status-warning" },
  risk: { label: "At risk", cls: "bg-status-danger" },
} as const;

export default async function DashboardPage({ searchParams }: PageProps<"/app">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const days = (["7", "30", "90"].includes(String(sp.days)) ? Number(sp.days) : 30) as PeriodDays;
  const [d, checklist] = await Promise.all([getDashboard(ctx.agency.id, days), getChecklist(ctx.agency.id)]);
  const hasDemo = d.hasData && checklist.steps.find((s) => s.id === "demo")?.done;
  const setupCallUrl = process.env.NEXT_PUBLIC_SETUP_CALL_URL;

  return (
    <>
      <PageHeader
        title={sp.welcome ? `Welcome to Heldproof` : "Dashboard"}
        description={sp.welcome ? "Your workspace is ready. Start with demo data, or connect your tools." : `How every client is doing, last ${days} days.`}
        actions={
          <>
            {hasDemo && <SimulateActivityButton />}
            {d.hasData && <PeriodPicker value={days} />}
          </>
        }
      />

      <Celebrate agencyId={ctx.agency.id} milestones={checklist.milestones} />
      {!checklist.dismissed && !checklist.allDone && <OnboardingChecklist checklist={checklist} setupCallUrl={setupCallUrl} />}

      {!d.hasData ? (
        <EmptyState
          icon={LayoutDashboard}
          title="Your dashboard fills up as meetings come in"
          description="See Heldproof working in seconds with realistic demo data. Nothing is emailed to anyone, and you can remove it in one click."
          action={
            <>
              <DemoDataButton />
              <Link href="/app/integrations" className="inline-flex h-9 items-center rounded-md border bg-surface px-4 text-sm font-medium hover:bg-muted">
                Connect your tools
              </Link>
            </>
          }
        />
      ) : (
        <div className="grid gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Meetings held" help={LEDGER_HELP.held} value={formatNumber(d.cur.held)} delta={{ value: pctChange(d.cur.held, d.prev.held) }} hint={`of ${d.cur.booked} booked`} href="/app/meetings?view=all" />
            <StatCard label="Show rate" help={LEDGER_HELP.showRate} value={formatPercent(d.cur.showRate)} delta={{ value: pointChange(d.cur.showRate, d.prev.showRate), suffix: " pts" }} href="/app/meetings" />
            <StatCard label="Client-verified" help={LEDGER_HELP.verified} value={formatNumber(d.cur.verified)} tone="verified" delta={{ value: pctChange(d.cur.verified, d.prev.verified) }} hint={d.cur.qualifiedRate !== null ? `${formatPercent(d.cur.qualifiedRate)} qualified` : undefined} href="/app/meetings" />
            <StatCard label="Payable now" help={LEDGER_HELP.payable} value={formatMoney(d.cur.payableCents)} hint={d.cur.disputed ? `${d.cur.disputed} disputed held back` : "ready to invoice"} href="/app/billing" />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <div>
                  <CardTitle>Needs your attention</CardTitle>
                  <CardDescription>Clear these to keep clients happy and invoices clean.</CardDescription>
                </div>
              </CardHeader>
              {d.attention.length === 0 ? (
                <CardContent className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
                  <CircleCheck className="size-5 text-status-verified" aria-hidden /> All clear. Nothing needs you right now.
                </CardContent>
              ) : (
                <ul>
                  {d.attention.map((a) => (
                    <li key={a.key} className="border-b last:border-0">
                      <Link href={a.href} className="group flex items-center gap-3 px-5 py-3 text-sm hover:bg-muted/50">
                        {a.tone === "danger" ? (
                          <AlertTriangle className="size-4 shrink-0 text-status-danger" aria-hidden />
                        ) : a.tone === "warning" ? (
                          <AlertTriangle className="size-4 shrink-0 text-status-warning" aria-hidden />
                        ) : (
                          <Info className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        )}
                        <span className="flex-1">{a.label}</span>
                        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Funnel</CardTitle>
                  <CardDescription>Sends and replies from your tools; meetings from the ledger.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <FunnelBars steps={d.funnel} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Activity</CardTitle>
                <CardDescription>Meetings by scheduled date.</CardDescription>
              </div>
              <div className="flex gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-status-booked" />Booked</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-status-held" />Held</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-status-verified" />Verified</span>
              </div>
            </CardHeader>
            <CardContent>
              <ActivityChart data={d.series} />
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <div>
                <CardTitle>Clients</CardTitle>
                <CardDescription>Last {days} days. Click a client for details.</CardDescription>
              </div>
              <Link href="/app/clients" className="text-[13px] text-muted-foreground hover:text-foreground">
                All clients →
              </Link>
            </CardHeader>
            <Table>
              <THead>
                <tr>
                  <TH>Client</TH>
                  <TH className="text-right">Booked</TH>
                  <TH className="text-right">Held</TH>
                  <TH className="hidden text-right sm:table-cell">Verified</TH>
                  <TH className="hidden text-right md:table-cell">Show rate</TH>
                  <TH className="hidden text-right md:table-cell">Qualified</TH>
                  <TH className="hidden text-right lg:table-cell">Payable</TH>
                  <TH>Health</TH>
                </tr>
              </THead>
              <TBody>
                {d.clients.map((c) => (
                  <TR key={c.id}>
                    <TD>
                      <Link href={`/app/clients/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                    </TD>
                    <TD className="text-right font-mono tabular-nums">{c.metrics.booked}</TD>
                    <TD className="text-right font-mono tabular-nums">{c.metrics.held}</TD>
                    <TD className="hidden text-right font-mono tabular-nums sm:table-cell">{c.metrics.verified}</TD>
                    <TD className="hidden text-right font-mono tabular-nums md:table-cell">{formatPercent(c.metrics.showRate)}</TD>
                    <TD className="hidden text-right font-mono tabular-nums md:table-cell">{formatPercent(c.metrics.qualifiedRate)}</TD>
                    <TD className="hidden text-right font-mono tabular-nums lg:table-cell">{c.metrics.payableCents ? formatMoney(c.metrics.payableCents) : "—"}</TD>
                    <TD>
                      <span className="inline-flex items-center gap-1.5 text-xs" title={c.health.reasons.join(" · ") || "No warning signs"}>
                        <span className={cn("size-2 rounded-full", HEALTH[c.health.level].cls)} aria-hidden />
                        {HEALTH[c.health.level].label}
                      </span>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </div>
      )}
    </>
  );
}
