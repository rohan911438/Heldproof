import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";
import { getPublicEnv } from "@/lib/env";

/** Supabase client for Client Components (runs in the browser). */
export function createClient() {
  const env = getPublicEnv();
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
