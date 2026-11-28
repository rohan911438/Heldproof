import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** In-app notification for every member of an agency (optionally only admins). */
export async function notifyAgency(
  agencyId: string,
  n: { type: string; title: string; body?: string; href?: string },
  opts: { adminsOnly?: boolean; exceptUserId?: string } = {},
) {
  const admin = createAdminClient();
  let q = admin.from("agency_members").select("user_id, role").eq("agency_id", agencyId);
  if (opts.adminsOnly) q = q.in("role", ["owner", "admin"]);
  const { data: members } = await q;
  const rows = (members ?? [])
    .filter((m) => m.user_id !== opts.exceptUserId)
    .map((m) => ({ user_id: m.user_id, agency_id: agencyId, type: n.type, title: n.title, body: n.body ?? null, href: n.href ?? null }));
  if (rows.length) await admin.from("notifications").insert(rows);
}
