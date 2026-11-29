import "server-only";
import { localParts } from "@/lib/jobs/schedule";
import { weekStart } from "@/lib/reports/core";
import { sendEmail } from "@/lib/email/send";
import { lifecycleEmail, weeklyDigestEmail } from "@/lib/email/templates";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Heldproof-branded mail to agency teams: the Monday digest and up to four onboarding emails.
 * Runs from the hourly job. Dedupe is by (recipient, template key) in email_log, and the job lease
 * prevents concurrent runs, so each email goes out at most once.
 */

type Admin = ReturnType<typeof createAdminClient>;
type Recipient = { userId: string; email: string; unsubscribeToken: string | null; weeklyDigest: boolean; productUpdates: boolean };

export const DIGEST_HOUR = 8;

/** Onboarding steps: which day after signup, and whether the agency still needs the nudge. */
export const LIFECYCLE_STEPS = ["welcome", "connect_tool", "invite_client", "week_recap"] as const;
export type LifecycleStep = (typeof LIFECYCLE_STEPS)[number];
export type LifecycleFacts = { ageDays: number; hasIntegration: boolean; hasClientInvite: boolean };

/** Pure: the onboarding email due now for an agency, if any (the most recent eligible step wins). */
export function lifecycleStepDue(f: LifecycleFacts): LifecycleStep | null {
  if (f.ageDays >= 7 && f.ageDays < 10) return "week_recap";
  if (f.ageDays >= 3 && f.ageDays < 7) return f.hasClientInvite ? null : "invite_client";
  if (f.ageDays >= 1 && f.ageDays < 3) return f.hasIntegration ? null : "connect_tool";
  if (f.ageDays < 1) return "welcome";
  return null;
}

async function recipients(admin: Admin, agencyId: string, ownersOnly: boolean): Promise<Recipient[]> {
  let q = admin.from("agency_members").select("user_id, role").eq("agency_id", agencyId);
  if (ownersOnly) q = q.eq("role", "owner");
  const { data: members } = await q;
  const ids = (members ?? []).map((m) => m.user_id);
  if (!ids.length) return [];
  const [{ data: profiles }, { data: prefs }] = await Promise.all([
    admin.from("profiles").select("id, email").in("id", ids),
    admin.from("email_preferences").select("user_id, weekly_digest, product_updates, unsubscribe_token").in("user_id", ids),
  ]);
  const prefBy = new Map((prefs ?? []).map((p) => [p.user_id, p]));
  return (profiles ?? [])
    .filter((p) => p.email)
    .map((p) => {
      const pref = prefBy.get(p.id);
      return {
        userId: p.id,
        email: p.email,
        unsubscribeToken: pref?.unsubscribe_token ?? null,
        weeklyDigest: pref?.weekly_digest ?? true,
        productUpdates: pref?.product_updates ?? true,
      };
    });
}

/** Ensures a preferences row exists so every non-transactional email carries a working unsubscribe link. */
async function unsubscribeUrl(admin: Admin, r: Recipient, list: "weekly_digest" | "product_updates") {
  let token = r.unsubscribeToken;
  if (!token) {
    const { data } = await admin.from("email_preferences").upsert({ user_id: r.userId }, { onConflict: "user_id" }).select("unsubscribe_token").single();
    token = data?.unsubscribe_token ?? null;
  }
  return token ? `${siteUrl()}/unsubscribe/${token}?list=${list}` : `${siteUrl()}/app/settings/profile`;
}

async function alreadySent(admin: Admin, to: string, template: string) {
  const { count } = await admin.from("email_log").select("id", { count: "exact", head: true }).eq("to_email", to).eq("template", template).in("status", ["sent", "queued", "sending", "skipped"]);
  return (count ?? 0) > 0;
}

async function digestFor(admin: Admin, agency: { id: string; name: string }) {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const m = () => admin.from("meetings").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("is_demo", false);
  const [booked, held, verified, payable, disputes, review, broken] = await Promise.all([
    count(m().gte("booked_at", since)),
    count(m().gte("held_at", since)),
    count(m().gte("verified_at", since).eq("state", "client_verified")),
    count(m().eq("billing_status", "payable")),
    count(admin.from("disputes").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("status", "open")),
    count(admin.from("integration_review_items").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("status", "open")),
    count(admin.from("integrations").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("status", "error")),
  ]);
  const attention: string[] = [];
  if (disputes) attention.push(`${disputes} open dispute${disputes === 1 ? "" : "s"}`);
  if (review) attention.push(`${review} integration event${review === 1 ? "" : "s"} need${review === 1 ? "s" : ""} review`);
  if (broken) attention.push(`${broken} integration${broken === 1 ? " has" : "s have"} stopped syncing`);
  return {
    lines: [
      { label: "Meetings booked", value: String(booked) },
      { label: "Meetings held", value: String(held) },
      { label: "Client-verified", value: String(verified) },
      { label: "Payable now", value: String(payable) },
    ],
    attention,
    empty: booked + held + verified + payable === 0 && attention.length === 0,
  };
}

const LIFECYCLE_COPY: Record<LifecycleStep, { heading: string; paragraphs: string[]; cta: { label: string; path: string } }> = {
  welcome: {
    heading: "Welcome to Heldproof",
    paragraphs: [
      "Your workspace is ready. Heldproof turns every booked meeting into proof your client has already agreed to, so month end stops being a negotiation.",
      "The fastest way to see it working is the demo data: click around, verify a meeting as the client would, and generate an invoice. When you're ready, connect your sending tool and calendar.",
      "Reply to this email if you'd like a hand. The founder sets up workspaces personally within 24 hours.",
    ],
    cta: { label: "Open your workspace", path: "/app" },
  },
  connect_tool: {
    heading: "Connect your first tool (about 2 minutes)",
    paragraphs: [
      "Heldproof reads bookings from your sequencer and calendar, and proof of attendance from your recorder. Keys are read-only and encrypted, and we never send from or change your tools.",
      "Start with whichever you use most: Smartlead, Instantly, Cal.com, Calendly, Fathom or Fireflies.",
    ],
    cta: { label: "Connect a tool", path: "/app/integrations" },
  },
  invite_client: {
    heading: "Invite your first client to their portal",
    paragraphs: [
      "Verification is where Heldproof pays off: your client confirms each meeting with one tap from email, no login needed, and anything they don't answer auto-confirms after your window.",
      "Add a client, set their billing rule, then invite them from the client's Portal access tab.",
    ],
    cta: { label: "Add a client", path: "/app/clients" },
  },
  week_recap: {
    heading: "Your first week with Heldproof",
    paragraphs: [
      "A week in, here's the habit that makes Heldproof stick: check Needs attention on your dashboard each morning, and let the Friday report drafts do your client updates.",
      "If anything is slowing you down, reply and tell us. Every reply is read by the founder.",
    ],
    cta: { label: "Open your dashboard", path: "/app" },
  },
};

export async function runLifecycle(timeUp: () => boolean) {
  const admin = createAdminClient();
  const now = new Date();
  const out = { digests: 0, lifecycle: 0 };
  const { data: agencies } = await admin.from("agencies").select("id, name, timezone, created_at").limit(1000);
  for (const a of agencies ?? []) {
    if (timeUp()) break;
    const local = localParts(now, a.timezone);

    // Monday digest from 08:00 local, deduped per week.
    if (local.dow === 0 && local.hour >= DIGEST_HOUR) {
      const week = weekStart(new Date(`${local.date}T00:00:00Z`));
      const template = `weekly_digest:${week}`;
      const people = (await recipients(admin, a.id, false)).filter((r) => r.weeklyDigest);
      if (people.length) {
        const digest = await digestFor(admin, a);
        if (!digest.empty) {
          for (const r of people) {
            if (await alreadySent(admin, r.email, template)) continue;
            const unsub = await unsubscribeUrl(admin, r, "weekly_digest");
            const res = await sendEmail({
              to: r.email,
              template,
              kind: "digest",
              agencyId: a.id,
              email: weeklyDigestEmail({ agencyName: a.name, lines: digest.lines, attention: digest.attention, url: `${siteUrl()}/app`, unsubscribeUrl: unsub }),
              unsubscribeUrl: unsub,
            });
            if (res.status === "sent" || res.status === "queued") out.digests++;
          }
        }
      }
    }

    // Onboarding sequence for agency owners.
    const ageDays = (now.getTime() - new Date(a.created_at).getTime()) / 86_400_000;
    if (ageDays >= 10) continue;
    const [{ count: integrations }, { count: invites }] = await Promise.all([
      admin.from("integrations").select("id", { count: "exact", head: true }).eq("agency_id", a.id).eq("is_demo", false),
      admin.from("invites").select("id", { count: "exact", head: true }).eq("agency_id", a.id).not("client_id", "is", null),
    ]);
    const step = lifecycleStepDue({ ageDays, hasIntegration: (integrations ?? 0) > 0, hasClientInvite: (invites ?? 0) > 0 });
    if (!step) continue;
    const copy = LIFECYCLE_COPY[step];
    for (const r of (await recipients(admin, a.id, true)).filter((x) => x.productUpdates)) {
      const template = `lifecycle:${step}`;
      if (await alreadySent(admin, r.email, template)) continue;
      const unsub = await unsubscribeUrl(admin, r, "product_updates");
      const email = lifecycleEmail({ heading: copy.heading, paragraphs: copy.paragraphs, cta: { label: copy.cta.label, url: `${siteUrl()}${copy.cta.path}` }, unsubscribeUrl: unsub });
      const res = await sendEmail({ to: r.email, template, kind: "lifecycle", agencyId: a.id, email, unsubscribeUrl: unsub });
      if (res.status === "sent" || res.status === "queued") out.lifecycle++;
    }
  }
  return out;
}
