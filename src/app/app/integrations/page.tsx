import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Inbox } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/states";
import { PROVIDER_INFO } from "@/lib/integrations";
import { createClient } from "@/lib/supabase/server";
import { formatRelative } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { ConnectButton } from "./connect";
import { hoursAgoIso, STATUS_UI } from "./status";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const ctx = await requireAgency();
  const supabase = await createClient();
  const [{ data: integrations }, { data: deliveries }, { count: reviewCount }] = await Promise.all([
    supabase
      .from("integrations")
      .select(
        "id, provider, label, status, credentials_hint, last_synced_at, last_error, is_demo, created_at",
      )
      .eq("agency_id", ctx.agency.id)
      .neq("status", "disconnected")
      .order("created_at"),
    supabase
      .from("webhook_deliveries")
      .select("integration_id, status")
      .eq("agency_id", ctx.agency.id)
      .gte("received_at", hoursAgoIso(24))
      .limit(5000),
    supabase
      .from("integration_review_items")
      .select("id", { count: "exact", head: true })
      .eq("agency_id", ctx.agency.id)
      .eq("status", "open"),
  ]);
  const isAdmin = ctx.role !== "member";
  const per = new Map<string, number>();
  for (const d of deliveries ?? [])
    if (d.integration_id && d.status !== "rejected")
      per.set(d.integration_id, (per.get(d.integration_id) ?? 0) + 1);
  const categories = ["Sending tools", "Calendars", "Recorders"] as const;

  return (
    <>
      <PageHeader
        title="Integrations"
        description="Connect the tools you already use. Heldproof only reads from them; it never sends emails or changes anything there."
      />
      {(reviewCount ?? 0) > 0 && (
        <Link
          href="/app/integrations/review"
          className="border-status-warning/40 bg-status-warning/5 hover:bg-status-warning/10 mb-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm"
        >
          <Inbox className="text-status-warning size-4" aria-hidden />
          <span className="flex-1">
            <strong>{reviewCount}</strong> incoming item{reviewCount === 1 ? "" : "s"} need
            {reviewCount === 1 ? "s" : ""} a quick decision (couldn&apos;t be matched
            automatically).
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
      <div className="grid gap-8">
        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="text-muted-foreground mb-3 text-sm font-medium">{cat}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {PROVIDER_INFO.filter((p) => p.category === cat).map((p) => {
                const mine = (integrations ?? []).filter((i) => i.provider === p.id);
                return (
                  <Card key={p.id} className="flex flex-col p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="bg-muted inline-flex size-9 items-center justify-center rounded-lg text-sm font-semibold"
                          aria-hidden
                        >
                          {p.name.slice(0, 2)}
                        </span>
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-muted-foreground text-xs">{p.blurb}</p>
                        </div>
                      </div>
                      {isAdmin && (
                        <ConnectButton
                          provider={p.id}
                          name={p.name}
                          keyLabel={p.keyLabel}
                          keyHelp={p.keyHelp}
                          again={mine.length > 0}
                        />
                      )}
                    </div>
                    {mine.length > 0 && (
                      <ul className="mt-3 grid gap-2">
                        {mine.map((i) => {
                          const s = STATUS_UI[i.status] ?? STATUS_UI.connected!;
                          return (
                            <li key={i.id}>
                              <Link
                                href={`/app/integrations/${i.id}`}
                                className="hover:bg-muted flex items-center gap-3 rounded-lg border px-3 py-2 text-sm"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-2">
                                    <span className="truncate font-medium">{i.label}</span>
                                    {i.is_demo && <Badge>Demo</Badge>}
                                  </span>
                                  <span className="text-muted-foreground block text-xs">
                                    {i.status === "error" && i.last_error ? (
                                      <span className="text-status-danger inline-flex items-center gap-1">
                                        <AlertTriangle className="size-3" aria-hidden />{" "}
                                        {i.last_error}
                                      </span>
                                    ) : (
                                      <>
                                        {i.last_synced_at
                                          ? `Synced ${formatRelative(i.last_synced_at)}`
                                          : "Not synced yet"}{" "}
                                        · {per.get(i.id) ?? 0} deliveries in 24h
                                        {i.credentials_hint && ` · key ${i.credentials_hint}`}
                                      </>
                                    )}
                                  </span>
                                </span>
                                <Badge tone={s.tone}>{s.label}</Badge>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
        <p className="text-muted-foreground text-sm">
          No tool for something? You can always{" "}
          <Link href="/app/meetings" className="text-accent font-medium hover:underline">
            add meetings and evidence by hand
          </Link>
          .
        </p>
      </div>
    </>
  );
}
