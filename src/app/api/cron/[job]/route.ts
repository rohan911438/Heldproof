import { timingSafeEqual } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import { JOB_NAMES, runJob, type JobName } from "@/server/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Cron entry point: /api/cron/sync | /api/cron/hourly | /api/cron/daily
 * Authorization: Bearer CRON_SECRET. GET is what Vercel Cron sends; POST is for other schedulers.
 */
async function handle(req: Request, ctx: RouteContext<"/api/cron/[job]">) {
  const secret = getServerEnv().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });

  const { job } = await ctx.params;
  if (!(JOB_NAMES as readonly string[]).includes(job)) return new Response("Unknown job", { status: 404 });
  try {
    const result = await runJob(job as JobName);
    return Response.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error("[cron]", job, err instanceof Error ? err.message : err);
    return Response.json({ ok: false }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
