import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ExternalLink, Inbox } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/states";
import { getAdapter, PROVIDER_INFO } from "@/lib/integrations";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatRelative } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { STATUS_UI } from "../status";
import {
  ApiKeyForm,
  CopyField,
  DefaultClientSelect,
  DeliveryRow,
  DisconnectButton,
  SecretField,
  SyncButton,
  TestEventButton,
} from "./controls";

export const metadata: Metadata = { title: "Integration" };

export default async function IntegrationPage({
  params,
}: PageProps<"/app/integrations/[integrationId]">) {
  const { integrationId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(integrationId)) notFound();
  const ctx = await requireAgency();
  const supabase = await createClient();
  const { data: integ } = await supabase
    .from("integrations")
    .select(
      "id, provider, label, status, credentials_hint, webhook_token, last_synced_at, last_error, consecutive_failures, settings, is_demo, created_at",
    )
    .eq("id", integrationId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!integ) notFound();
  const info = PROVIDER_INFO.find((p) => p.id === integ.provider);
  const adapter = getAdapter(integ.provider);
  const [
    { data: deliveries },
    { data: clients },
    { count: campaignCount },
    { count: reviewCount },
  ] = await Promise.all([
    supabase
      .from("webhook_deliveries")
      .select("id, status, error, received_at, processed_at, attempts, provider_event_id")
      .eq("integration_id", integ.id)
      .order("received_at", { ascending: false })
      .limit(100),
    supabase
      .from("clients")
      .select("id, name")
      .eq("agency_id", ctx.agency.id)
      .neq("status", "archived")
      .order("name"),
    supabase
      .from("campaigns")
      .select("id", { count: "exact", head: true })
      .eq("integration_id", integ.id),
    supabase
      .from("integration_review_items")
      .select("id", { count: "exact", head: true })
      .eq("integration_id", integ.id)
      .eq("status", "open"),
  ]);
  const isAdmin = ctx.role !== "member";
  const s = STATUS_UI[integ.status] ?? STATUS_UI.connected!;
  const webhookUrl = `${siteUrl()}/api/webhooks/${integ.provider}/${integ.webhook_token}`;
  const defaultClientId =
    (integ.settings as { defaultClientId?: string | null } | null)?.defaultClientId ?? null;
  const isCalendar = info?.category === "Calendars";
  const lastOk = (deliveries ?? []).find(
    (d) => d.status === "processed" || d.status === "duplicate",
  );

  return (
    <>
      <PageHeader
        title={integ.label}
        description={info?.blurb}
        breadcrumbs={[{ label: "Integrations", href: "/app/integrations" }, { label: integ.label }]}
        actions={
          <span className="flex items-center gap-2">
            {integ.is_demo && <Badge>Demo</Badge>}
            <Badge tone={s.tone}>{s.label}</Badge>
          </span>
        }
      />

      {integ.status === "error" && (
        <div
          role="alert"
          className="border-status-danger/30 bg-status-danger/5 mb-4 grid gap-1 rounded-lg border px-4 py-3 text-sm"
        >
          <p className="text-status-danger flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4" aria-hidden />{" "}
            {integ.last_error ?? "This integration stopped working."}
          </p>
          <p className="text-muted-foreground">
            {adapter?.auth === "api_key"
              ? `How to fix: create a new API key in ${info?.name} and paste it below, then press Sync now. Nothing is lost while it's broken; webhooks keep being recorded.`
              : `How to fix: check the webhook URL and signing secret in ${info?.name} match the ones below, then press Send test event.`}
          </p>
        </div>
      )}
      {(reviewCount ?? 0) > 0 && (
        <Link
          href="/app/integrations/review"
          className="border-status-warning/40 bg-status-warning/5 hover:bg-status-warning/10 mb-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm"
        >
          <Inbox className="text-status-warning size-4" aria-hidden /> {reviewCount} item
          {reviewCount === 1 ? "" : "s"} from this integration need a decision.
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-6">
          {integ.is_demo ? (
            <Card>
              <CardContent className="text-muted-foreground pt-5 text-sm">
                This is a demo integration with simulated data. Connect your real{" "}
                {info?.name ?? "tool"} from the Integrations page; demo data can be removed in
                Settings → Demo data.
              </CardContent>
            </Card>
          ) : (
            <>
              {adapter?.auth === "api_key" && (
                <Card>
                  <CardHeader>
                    <CardTitle>API key</CardTitle>
                    <CardDescription>
                      Saved key {integ.credentials_hint ?? "(none)"}. Synced{" "}
                      {integ.last_synced_at ? formatRelative(integ.last_synced_at) : "never"};{" "}
                      {campaignCount ?? 0} campaigns found.{" "}
                      {(campaignCount ?? 0) > 0 && (
                        <Link
                          href="/app/campaigns?view=unmapped"
                          className="text-accent hover:underline"
                        >
                          Map campaigns to clients
                        </Link>
                      )}
                    </CardDescription>
                  </CardHeader>
                  {isAdmin && (
                    <CardContent className="grid gap-3">
                      <SyncButton id={integ.id} />
                      <ApiKeyForm id={integ.id} label={info?.keyLabel ?? "API key"} />
                    </CardContent>
                  )}
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Webhook</CardTitle>
                  <CardDescription>
                    {adapter?.signsWebhooks
                      ? "Each delivery is checked against the signing secret."
                      : `${info?.name} doesn't sign webhooks, so keep this URL private: it works like a password.`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <CopyField label="Webhook URL" value={webhookUrl} />
                  {adapter?.signsWebhooks && isAdmin && (
                    <SecretField id={integ.id} provider={integ.provider} />
                  )}
                  {info && (
                    <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
                      {info.setup.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    {isAdmin && <TestEventButton id={integ.id} />}
                    {info && (
                      <a
                        href={info.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-accent inline-flex items-center gap-1 text-sm hover:underline"
                      >
                        {info.name} docs <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    )}
                    <span className="text-muted-foreground text-xs">
                      {lastOk
                        ? `Last delivery ${formatRelative(lastOk.received_at)}`
                        : "Nothing received yet"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Activity</CardTitle>
              <CardDescription>
                The last 100 deliveries. Failures can be retried after you fix the cause.
              </CardDescription>
            </CardHeader>
            {deliveries?.length ? (
              <ul className="divide-y border-t">
                {deliveries.map((d) => (
                  <DeliveryRow
                    key={d.id}
                    d={{ ...d, when: formatDateTime(d.received_at) }}
                    canRetry={isAdmin}
                  />
                ))}
              </ul>
            ) : (
              <CardContent className="text-muted-foreground text-sm">
                No deliveries yet.
              </CardContent>
            )}
          </Card>
        </div>

        <div className="grid content-start gap-4">
          {isAdmin && !integ.is_demo && (
            <Card>
              <CardHeader>
                <CardTitle>{isCalendar ? "Client for bookings" : "Fallback client"}</CardTitle>
                <CardDescription>
                  {isCalendar
                    ? "Bookings are matched to a client through the lead's campaign. If there's no match, they go to this client (or to the review queue if none is set)."
                    : "Used when an event's campaign isn't mapped to a client yet."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DefaultClientSelect
                  id={integ.id}
                  value={defaultClientId}
                  clients={clients ?? []}
                />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="grid gap-1.5 pt-5 text-sm">
              <p className="flex justify-between">
                <span className="text-muted-foreground">Connected</span>{" "}
                {formatRelative(integ.created_at)}
              </p>
              <p className="flex justify-between">
                <span className="text-muted-foreground">Failures in a row</span>{" "}
                {integ.consecutive_failures}
              </p>
              <p className="text-muted-foreground text-xs">
                After 3 failures in a row, admins get a notification. It clears on the next success.
              </p>
            </CardContent>
          </Card>
          {isAdmin && !integ.is_demo && <DisconnectButton id={integ.id} label={integ.label} />}
        </div>
      </div>
    </>
  );
}
