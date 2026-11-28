"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, userMessage, type ActionResult } from "@/lib/action";
import { calculateInvoice, monthPeriod } from "@/lib/billing/calculate";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { loadInvoiceInputs } from "@/server/billing";

const createSchema = z.object({
  clientId: z.uuid(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  excluded: z
    .array(
      z.object({
        meetingId: z.uuid(),
        reason: z
          .string()
          .trim()
          .min(3, { error: "Give a short reason for each removed meeting." })
          .max(300),
      }),
    )
    .max(500),
  custom: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(200),
        amountCents: z.number().int().min(-10_000_000).max(10_000_000),
      }),
    )
    .max(20),
  notes: z.string().trim().max(1000).optional(),
});

export async function createInvoiceAction(
  input: z.input<typeof createSchema>,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireAgency("admin");
  const parsed = createSchema.safeParse(input);
  if (!parsed.success)
    return fail(parsed.error.issues[0]?.message ?? "Check the invoice and try again.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("id", d.clientId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!client) return fail("Client not found.");

  // Recalculate on the server from the ledger; never trust client-side amounts.
  const period = monthPeriod(d.month);
  const { meetings, rules } = await loadInvoiceInputs(supabase, d.clientId, period);
  const calc = calculateInvoice(meetings, rules, period, {
    excludeIds: d.excluded.map((e) => e.meetingId),
    customLines: d.custom.map((c) => ({ description: c.description, amount_cents: c.amountCents })),
  });
  if (!calc.lines.length) return fail("There's nothing to invoice for this month.");
  if (calc.subtotal_cents < 0) return fail("The invoice total can't be negative.");

  const { data: id, error } = await supabase.rpc("create_invoice", {
    p_client_id: d.clientId,
    p_period_start: period.start,
    p_period_end: period.end,
    p_currency: calc.currency,
    p_lines: calc.lines,
    p_excluded: d.excluded.map((e) => ({ meeting_id: e.meetingId, reason: e.reason })),
    p_notes: d.notes || undefined,
  });
  if (error) return fail(userMessage(error, "Couldn't create the invoice. Refresh and try again."));
  revalidatePath("/app", "layout");
  return ok({ id: id as string }, "Invoice created");
}

export async function setInvoiceStatus(
  invoiceId: string,
  status: "sent" | "paid",
): Promise<ActionResult> {
  const ctx = await requireAgency("admin");
  if (!z.uuid().safeParse(invoiceId).success) return fail("Invoice not found.");
  const supabase = await createClient();
  const { data: inv } = await supabase
    .from("invoices")
    .select("status")
    .eq("id", invoiceId)
    .eq("agency_id", ctx.agency.id)
    .maybeSingle();
  if (!inv) return fail("Invoice not found.");
  const allowed =
    status === "sent" ? inv.status === "draft" : inv.status === "draft" || inv.status === "sent";
  if (!allowed) return fail(`A ${inv.status} invoice can't be marked ${status}.`);
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("invoices")
    .update(
      status === "sent"
        ? { status, sent_at: now }
        : { status, paid_at: now, sent_at: inv.status === "draft" ? now : undefined },
    )
    .eq("id", invoiceId);
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(
    undefined,
    status === "sent"
      ? "Marked as sent. Your client can now see it in their portal."
      : "Marked as paid",
  );
}

export async function voidInvoiceAction(invoiceId: string, reason: string): Promise<ActionResult> {
  await requireAgency("admin");
  if (!z.uuid().safeParse(invoiceId).success) return fail("Invoice not found.");
  if (reason.trim().length < 3) return fail("Give a short reason for voiding.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_invoice", {
    p_invoice_id: invoiceId,
    p_reason: reason.trim().slice(0, 500),
  });
  if (error) return fail(userMessage(error));
  revalidatePath("/app", "layout");
  return ok(undefined, "Invoice voided. Its meetings are payable again.");
}
