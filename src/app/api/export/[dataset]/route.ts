import { toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";
import { AuthorizationError, getUser, requireAgency } from "@/server/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Columns per dataset. Reads go through RLS with the signed-in user's session, scoped to the active agency. */
const DATASETS = {
  meetings: {
    table: "meetings",
    columns: ["id", "client_id", "campaign_id", "lead_id", "state", "title", "scheduled_for", "duration_minutes", "booked_at", "held_at", "verified_at", "verified_via", "not_qualified_reason", "not_qualified_note", "cancel_reason", "billing_status", "amount_cents", "currency", "invoice_id", "source", "is_demo", "created_at"],
    order: "scheduled_for",
  },
  events: {
    table: "events",
    columns: ["id", "client_id", "campaign_id", "lead_id", "type", "occurred_at", "provider", "provider_event_id", "is_demo", "created_at"],
    order: "occurred_at",
  },
  invoices: {
    table: "invoices",
    // share_token is deliberately excluded: it grants public access to the evidence page.
    columns: ["id", "number", "client_id", "status", "period_start", "period_end", "currency", "subtotal_cents", "sent_at", "paid_at", "voided_at", "void_reason", "is_demo", "created_at"],
    order: "created_at",
  },
  leads: {
    table: "leads",
    columns: ["id", "client_id", "email", "full_name", "title", "company", "company_domain", "linkedin_url", "is_demo", "created_at"],
    order: "created_at",
  },
} as const;
type Dataset = keyof typeof DATASETS;

const PAGE = 1000;
const MAX_ROWS = 100_000;

export async function GET(_req: Request, ctx: RouteContext<"/api/export/[dataset]">) {
  const { dataset } = await ctx.params;
  if (!(dataset in DATASETS)) return new Response("Unknown dataset", { status: 404 });
  if (!(await getUser())) return new Response("Unauthorized", { status: 401 });
  let agency;
  try {
    ({ agency } = await requireAgency("admin"));
  } catch (e) {
    if (e instanceof AuthorizationError) return new Response("Only admins can export data.", { status: 403 });
    throw e;
  }

  const spec = DATASETS[dataset as Dataset];
  const supabase = await createClient();
  const rows: unknown[][] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase
      .from(spec.table)
      .select(spec.columns.join(","))
      .eq("agency_id", agency.id)
      .order(spec.order, { ascending: true })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return new Response(`Export failed: ${error.message}`, { status: 500 });
    for (const r of (data ?? []) as unknown as Record<string, unknown>[]) rows.push(spec.columns.map((c) => r[c]));
    if (!data || data.length < PAGE) break;
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response(toCsv([...spec.columns], rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="heldproof-${agency.slug}-${dataset}-${date}.csv"`,
      "cache-control": "no-store",
    },
  });
}
