import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Best-effort client IP from proxy headers (Vercel / Docker reverse proxy). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Fixed-window limiter backed by Postgres (`hit_rate_limit`). Returns true when the request may proceed.
 * Fails open if the limiter itself is unavailable, so an infrastructure hiccup never locks users out.
 */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
    if (error) {
      console.warn("[rate-limit] unavailable", error.message);
      return true;
    }
    return data !== false;
  } catch (e) {
    console.warn("[rate-limit] unavailable", e instanceof Error ? e.message : e);
    return true;
  }
}

export const RATE_LIMITED_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";
