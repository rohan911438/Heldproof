import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { getServerEnv } from "@/lib/env";

/**
 * Privileged Supabase client using the secret key. BYPASSES Row Level Security.
 * Use only in trusted server code (webhooks, cron jobs) and always scope
 * queries to the right agency explicitly.
 */
export function createAdminClient() {
  const env = getServerEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
