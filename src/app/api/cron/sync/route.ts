import { getServerEnv } from "@/lib/env";
import { timingSafeEqual } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncAll } from "@/server/integrations";

export const dynamic = "force-dynamic";

/** Every 15 minutes (wired in prompt 16). Authorization: Bearer CRON_SECRET. */
export async function POST(req: Request) {
  const secret = getServerEnv().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(auth, `Bearer ${secret}`))
    return new Response("Unauthorized", { status: 401 });

  const admin = createAdminClient();
  const { data: run } = await admin
    .from("job_runs")
    .insert({ job: "integrations_sync" })
    .select("id")
    .single();
  try {
    const results = await syncAll({ spacingMs: 1500 });
    const failed = results.filter((r) => !r.ok).length;
    if (run)
      await admin
        .from("job_runs")
        .update({
          status: "ok",
          finished_at: new Date().toISOString(),
          details: { total: results.length, failed },
        })
        .eq("id", run.id);
    return Response.json({ ok: true, total: results.length, failed });
  } catch (err) {
    if (run)
      await admin
        .from("job_runs")
        .update({
          status: "failed",
          finished_at: new Date().toISOString(),
          details: { error: err instanceof Error ? err.message : String(err) },
        })
        .eq("id", run.id);
    return Response.json({ ok: false }, { status: 500 });
  }
}
