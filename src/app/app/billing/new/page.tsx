import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/states";
import { calculateInvoice, monthPeriod } from "@/lib/billing/calculate";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { loadInvoiceInputs, monthLabel } from "@/server/billing";
import { InvoiceBuilder } from "./builder";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: PageProps<"/app/billing/new">) {
  const ctx = await requireAgency("admin");
  const sp = await searchParams;
  const clientId = typeof sp.client === "string" ? sp.client : "";
  const month =
    typeof sp.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : "";
  if (!/^[0-9a-f-]{36}$/.test(clientId) || !month) redirect("/app/billing");
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, name")
    .eq("id", clientId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!client) notFound();

  const period = monthPeriod(month);
  const { meetings, rules } = await loadInvoiceInputs(supabase, clientId, period);
  const calc = calculateInvoice(meetings, rules, period);
  const evidenceCounts = new Map<string, number>();
  const ids = calc.lines.map((l) => l.meeting_id).filter(Boolean) as string[];
  if (ids.length) {
    const { data: ev } = await supabase
      .from("meeting_evidence")
      .select("meeting_id")
      .in("meeting_id", ids);
    for (const e of ev ?? [])
      evidenceCounts.set(e.meeting_id, (evidenceCounts.get(e.meeting_id) ?? 0) + 1);
  }
  const { data: existing } = await supabase
    .from("invoices")
    .select("id, number")
    .eq("client_id", clientId)
    .eq("period_start", period.start)
    .neq("status", "void")
    .limit(1)
    .maybeSingle();

  return (
    <>
      <PageHeader
        title={`New invoice · ${client.name}`}
        description={`${monthLabel(month)}. Lines come straight from the ledger; remove anything that shouldn't be billed (with a reason) or add a custom line.`}
        breadcrumbs={[
          { label: "Billing", href: `/app/billing?month=${month}` },
          { label: client.name },
        ]}
      />
      <InvoiceBuilder
        clientId={clientId}
        month={month}
        currency={calc.currency}
        warnings={calc.warnings}
        existing={existing}
        lines={calc.lines.map((l) => ({
          ...l,
          evidence: l.meeting_id ? (evidenceCounts.get(l.meeting_id) ?? 0) : null,
        }))}
        rules={rules}
        meetings={meetings}
      />
    </>
  );
}
