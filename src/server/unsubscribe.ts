import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const UNSUBSCRIBE_LISTS = {
  weekly_digest: "weekly digests",
  product_updates: "onboarding and product emails",
  report_copies: "copies of client reports",
} as const;
export type UnsubscribeList = keyof typeof UNSUBSCRIBE_LISTS;

export function parseList(value: unknown): UnsubscribeList {
  return typeof value === "string" && value in UNSUBSCRIBE_LISTS ? (value as UnsubscribeList) : "weekly_digest";
}

const TOKEN = /^[0-9a-f]{20,64}$/;

/** Turns one list off for the owner of `token`. Returns false for unknown tokens. Idempotent. */
export async function unsubscribe(token: string, list: UnsubscribeList): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const { data } = await createAdminClient()
    .from("email_preferences")
    .update({ weekly_digest: list === "weekly_digest" ? false : undefined, product_updates: list === "product_updates" ? false : undefined, report_copies: list === "report_copies" ? false : undefined, updated_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("user_id");
  return (data?.length ?? 0) > 0;
}
