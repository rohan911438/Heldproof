import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { StageBadge, StatCard } from "@/components/ledger";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, TBody, TD, TH, THead, TR, Table } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/states";
import { clientHealth, meetingMetrics, pctChange, periodBounds, splitByPeriod, type MetricMeeting } from "@/lib/metrics";
import { NOT_QUALIFIED_REASON_LABELS, type NotQualifiedReason } from "@/lib/ledger/transitions";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, formatDateTime, formatMoney, formatNumber, formatPercent } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { BillingRuleForm, CampaignMapper, ClientSettingsForm, InviteForm, MemberActions } from "./client-forms";

export const metadata: Metadata = { title: "Client" };

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "campaigns", label: "Campaigns" },
  { id: "billing", label: "Billing" },
  { id: "portal", label: "Portal access" },
  { id: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const MODEL_LABEL: Record<string, string> = { per_held: "Per held meeting", per_qualified: "Per qualified meeting", retainer: "Monthly retainer", hybrid: "Retainer + per meeting" };

export default async function ClientPage({ params, searchParams }: PageProps<"/app/clients/[clientId]">) {
  const ctx = await requireAgency();
  const { clientId } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(clientId)) notFound();
  const tab: Tab = (TABS.find((t) => t.id === sp.tab)?.id ?? "overview") as Tab;
  const supabase = await createClient();

  const { data: client } = await supabase.from("clients").select("*").eq("id", clientId).eq("agency_id", ctx.agency.id).maybeSingle();
  if (!client) notFound();
  const isAdmin = ctx.role !== "member";
  const b = periodBounds(30);

  const [meetingsRes, rulesRes, campaignsRes, membersRes, invitesRes, disputesRes] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, state, billing_status, scheduled_for, amount_cents, currency, not_qualified_reason, lead:leads(full_name, email, company)")
      .eq("client_id", clientId)
      .gte("scheduled_for", b.prevStart.toISOString())
      .order("scheduled_for", { ascending: false })
      .limit(2000),
    supabase.from("billing_rules").select("*").eq("client_id", clientId).order("effective_from", { ascending: false }),
    supabase.from("campaigns").select("id, name, client_id, stats, status, integration:integrations(label, provider)").eq("agency_id", ctx.agency.id).order("name"),
    supabase.from("client_members").select("id, user_id, role, created_at").eq("client_id", clientId),
    supabase.from("invites").select("id, email, client_role, created_at, expires_at").eq("client_id", clientId).is("accepted_at", null).is("revoked_at", null),
    supabase.from("disputes").select("id, meeting:meetings!inner(client_id)", { count: "exact", head: true }).eq("status", "open").eq("meeting.client_id", clientId),
  ]);

  const meetings = (meetingsRes.data ?? []) as (MetricMeeting & { id: string; currency: string | null; lead: { full_name: string | null; email: string; company: string | null } | null })[];
  const { current, previous } = splitByPeriod(meetings, b);
  const cur = meetingMetrics(current);
  const prev = meetingMetrics(previous);
  const health = clientHealth(cur, prev, { openDisputes: disputesRes.count ?? 0 });
  const today = new Date().toISOString().slice(0, 10);
  const rules = rulesRes.data ?? [];
  const activeRule = rules.find((r) => r.effective_from <= today);
  const currency = activeRule?.currency ?? "USD";

  const memberIds = (membersRes.data ?? []).map((m) => m.user_id);
  const { data: profiles } = memberIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", memberIds) : { data: [] };
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const portalUrl = `${siteUrl()}/p/${ctx.agency.slug}/${client.slug}`;
  const campaigns = campaignsRes.data ?? [];
  const mine = campaigns.filter((c) => c.client_id === clientId);

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Clients", href: "/app/clients" }, { label: client.name }]}
        title={
          <span className="flex items-center gap-2.5">
            {client.name}
            {client.is_demo && <Badge>Demo</Badge>}
            {client.status !== "active" && <Badge tone="warning">{client.status}</Badge>}
          </span>
        }
        description={client.website ? client.website.replace(/^https?:\/\//, "") : undefined}
        actions={
          client.portal_enabled && (
            <a href={`/p/${ctx.agency.slug}/${client.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-md border bg-surface px-3 text-sm font-medium hover:bg-muted">
              <ExternalLink className="size-4" /> View portal
            </a>
          )
        }
      />

      <nav className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b [scrollbar-width:none]" aria-label="Client sections">
        {TABS.filter((t) => isAdmin || t.id !== "settings").map((t) => (
          <Link
            key={t.id}
            href={`/app/clients/${clientId}${t.id === "overview" ? "" : `?tab=${t.id}`}`}
            className={cn("shrink-0 border-b-2 px-3 pt-2 pb-2.5 text-sm transition-colors", tab === t.id ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
            aria-current={tab === t.id ? "page" : undefined}
          >
            {t.label}
            {t.id === "campaigns" && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{mine.length}</span>}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Held (30d)" value={formatNumber(cur.held)} delta={{ value: pctChange(cur.held, prev.held) }} hint={`of ${cur.booked} booked`} />
            <StatCard label="Show rate" value={formatPercent(cur.showRate)} />
            <StatCard label="Verified" value={formatNumber(cur.verified)} tone="verified" hint={cur.qualifiedRate !== null ? `${formatPercent(cur.qualifiedRate)} qualified` : undefined} />
            <StatCard label="Payable now" value={formatMoney(cur.payableCents, currency)} href="/app/billing" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2 overflow-hidden">
              <CardHeader>
                <div>
                  <CardTitle>Recent meetings</CardTitle>
                </div>
                <Link href={`/app/meetings?client=${clientId}`} className="text-[13px] text-muted-foreground hover:text-foreground">
                  All meetings →
                </Link>
              </CardHeader>
              {meetings.length === 0 ? (
                <CardContent className="text-sm text-muted-foreground">No meetings in the last 60 days.</CardContent>
              ) : (
                <Table>
                  <TBody>
                    {meetings.slice(0, 8).map((m) => (
                      <TR key={m.id}>
                        <TD>
                          <Link href={`/app/meetings?client=${clientId}&meeting=${m.id}`} className="font-medium hover:underline">
                            {m.lead?.full_name || m.lead?.email}
                          </Link>
                          <div className="text-xs text-muted-foreground">{m.lead?.company}</div>
                        </TD>
                        <TD className="font-mono text-xs text-muted-foreground">{formatDateTime(m.scheduled_for, ctx.agency.timezone)}</TD>
                        <TD>
                          <StageBadge state={m.state} billing={m.billing_status} />
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>
            <div className="grid content-start gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className={cn("size-2.5 rounded-full", health.level === "good" ? "bg-status-verified" : health.level === "watch" ? "bg-status-warning" : "bg-status-danger")} />
                    {health.level === "good" ? "Healthy" : health.level === "watch" ? "Worth watching" : "At risk"}
                  </p>
                  <ul className="mt-2 grid gap-1 text-[13px] text-muted-foreground">
                    {health.reasons.length ? health.reasons.map((r) => <li key={r}>• {r}</li>) : <li>No warning signs in the last 30 days.</li>}
                  </ul>
                </CardContent>
              </Card>
              {Object.keys(cur.notQualifiedReasons).length > 0 && (
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Why meetings didn&apos;t qualify</CardTitle>
                      <CardDescription>From the client&apos;s own feedback.</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-1.5 text-sm">
                      {Object.entries(cur.notQualifiedReasons)
                        .sort((a, b) => b[1] - a[1])
                        .map(([r, n]) => (
                          <li key={r} className="flex justify-between">
                            <span>{NOT_QUALIFIED_REASON_LABELS[r as NotQualifiedReason] ?? r}</span>
                            <span className="font-mono text-muted-foreground">{n}</span>
                          </li>
                        ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "campaigns" && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Campaign mapping</CardTitle>
              <CardDescription>Meetings and replies from mapped campaigns are attributed to {client.name}.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {campaigns.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No campaigns yet. <Link href="/app/integrations" className="text-accent hover:underline">Connect a sending tool</Link> and its campaigns appear here.
              </p>
            ) : (
              <CampaignMapper
                clientId={clientId}
                readOnly={!isAdmin}
                campaigns={campaigns.map((c) => ({
                  id: c.id,
                  name: c.name,
                  tool: c.integration?.label ?? c.integration?.provider ?? "",
                  mappedTo: c.client_id,
                  sent: Number((c.stats as Record<string, number> | null)?.sent ?? 0),
                }))}
              />
            )}
          </CardContent>
        </Card>
      )}

      {tab === "billing" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <div>
                <CardTitle>{activeRule ? "Change billing rule" : "Set billing rule"}</CardTitle>
                <CardDescription>Rules are versioned. A new rule applies to meetings from its start date; past meetings keep their price.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>{isAdmin ? <BillingRuleForm clientId={clientId} current={activeRule ?? null} /> : <p className="text-sm text-muted-foreground">Only admins can change billing rules.</p>}</CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent>
              {rules.length === 0 ? (
                <p className="text-sm text-muted-foreground">No rules yet. Meetings won&apos;t become payable until you set one.</p>
              ) : (
                <ol className="grid gap-3">
                  {rules.map((r) => (
                    <li key={r.id} className={cn("rounded-lg border p-3 text-sm", r === activeRule && "border-accent/40 bg-accent-soft/40")}>
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{MODEL_LABEL[r.model]}</span>
                        {r === activeRule ? <Badge tone="verified">Active</Badge> : r.effective_from > today ? <Badge tone="held">Scheduled</Badge> : null}
                      </div>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {[r.retainer_cents ? `${formatMoney(r.retainer_cents, r.currency)}/mo` : null, r.price_per_meeting_cents ? `${formatMoney(r.price_per_meeting_cents, r.currency)}/meeting` : null, r.monthly_cap_cents ? `cap ${formatMoney(r.monthly_cap_cents, r.currency)}` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">From {formatDate(r.effective_from)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "portal" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3 overflow-hidden">
            <CardHeader>
              <div>
                <CardTitle>People with access</CardTitle>
                <CardDescription>Approvers can verify meetings and open disputes. Viewers can only look.</CardDescription>
              </div>
            </CardHeader>
            {(membersRes.data?.length ?? 0) + (invitesRes.data?.length ?? 0) === 0 ? (
              <CardContent className="text-sm text-muted-foreground">Nobody yet. Invite your main contact so they can verify meetings in one click.</CardContent>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Person</TH>
                    <TH>Role</TH>
                    <TH className="w-24" />
                  </tr>
                </THead>
                <TBody>
                  {(membersRes.data ?? []).map((m) => {
                    const p = profileById.get(m.user_id);
                    return (
                      <TR key={m.id}>
                        <TD>
                          <div className="font-medium">{p?.full_name || p?.email}</div>
                          {p?.full_name && <div className="text-xs text-muted-foreground">{p.email}</div>}
                        </TD>
                        <TD className="capitalize">{m.role}</TD>
                        <TD>{isAdmin && <MemberActions kind="member" id={m.id} label={p?.email ?? "this person"} />}</TD>
                      </TR>
                    );
                  })}
                  {(invitesRes.data ?? []).map((i) => (
                    <TR key={i.id}>
                      <TD>
                        <div className="font-medium">{i.email}</div>
                        <div className="text-xs text-muted-foreground">Invited {formatDate(i.created_at)} · pending</div>
                      </TD>
                      <TD className="capitalize text-muted-foreground">{i.client_role}</TD>
                      <TD>{isAdmin && <MemberActions kind="invite" id={i.id} label={i.email} />}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
          <div className="grid content-start gap-6 lg:col-span-2">
            {isAdmin && (
              <Card>
                <CardHeader>
                  <CardTitle>Invite someone</CardTitle>
                </CardHeader>
                <CardContent>
                  <InviteForm clientId={clientId} />
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle>Portal link</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <code className="block truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-xs">{portalUrl}</code>
                <p className="text-[13px] text-muted-foreground">{client.portal_enabled ? "Only invited people can sign in to it." : "The portal is turned off for this client. Turn it on in Settings."}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "settings" && isAdmin && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Client settings</CardTitle>
          </CardHeader>
          <CardContent>
            <ClientSettingsForm client={client} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
