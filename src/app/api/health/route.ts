import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Liveness + dependency check for uptime monitors.
 * Reports the serving region and round-trip time to Supabase Auth (no data is read).
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let supabase: { ok: boolean; latencyMs: number } | null = null;
  if (url && key) {
    const t = performance.now();
    try {
      const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(5000) });
      supabase = { ok: res.ok, latencyMs: Math.round(performance.now() - t) };
    } catch {
      supabase = { ok: false, latencyMs: Math.round(performance.now() - t) };
    }
  }
  const ok = supabase?.ok !== false;
  return NextResponse.json(
    {
      ok,
      service: "heldproof",
      version: process.env.npm_package_version ?? "0.1.0",
      region: process.env.VERCEL_REGION ?? "self-hosted",
      supabase,
    },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
