import "server-only";
import { sha256Hex } from "@/lib/crypto";
import { NOT_QUALIFIED_REASONS, type NotQualifiedReason } from "@/lib/ledger/transitions";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAgency } from "./notify";

export type LinkMeeting = {
  id: string;
  state: string;
  scheduled_for: string;
  lead: {
    full_name: string | null;
    email: string;
    title: string | null;
    company: string | null;
  } | null;
  client: { name: string; slug: string } | null;
  agency: {
    name: string;
    slug: string;
    logo_url: string | null;
    brand_color: string;
    timezone: string;
  } | null;
  evidence: {
    kind: string;
    title: string | null;
    url: string | null;
    visible_to_client: boolean;
  }[];
};

export type LinkState =
  | { status: "ok"; tokenId: string; userId: string; meeting: LinkMeeting }
  | {
      status: "used";
      action: string | null;
      usedAt: string;
      meeting: LinkMeeting | null;
      tokenId: string;
      userId: string;
    }
  | { status: "expired" | "invalid"; meeting: LinkMeeting | null };

const UNDO_MS = 10 * 60_000;

/** Looks up a verification token without consuming it. */
export async function loadLink(token: string): Promise<LinkState> {
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(token)) return { status: "invalid", meeting: null };
  const admin = createAdminClient();
  const { data: t } = await admin
    .from("verification_tokens")
    .select("id, meeting_id, user_id, expires_at, used_at, used_action")
    .eq("token_hash", await sha256Hex(token))
    .maybeSingle();
  if (!t) return { status: "invalid", meeting: null };

  const { data: m } = await admin
    .from("meetings")
    .select(
      "id, state, scheduled_for, lead:leads(full_name, email, title, company), client:clients(name, slug), agency:agencies(name, slug, logo_url, brand_color, timezone), evidence:meeting_evidence(kind, title, url, visible_to_client)",
    )
    .eq("id", t.meeting_id)
    .maybeSingle();
  const meeting = (m as LinkMeeting | null) ?? null;
  if (meeting) meeting.evidence = (meeting.evidence ?? []).filter((e) => e.visible_to_client);

  if (t.used_at)
    return {
      status: "used",
      action: t.used_action,
      usedAt: t.used_at,
      meeting,
      tokenId: t.id,
      userId: t.user_id,
    };
  if (new Date(t.expires_at).getTime() < Date.now() || !meeting)
    return { status: "expired", meeting };
  return { status: "ok", tokenId: t.id, userId: t.user_id, meeting };
}

export function canUndo(state: LinkState) {
  return (
    state.status === "used" &&
    (state.action === "qualified" || state.action === "not_qualified") &&
    Date.now() - new Date(state.usedAt).getTime() < UNDO_MS
  );
}

type Ctx = { ip: string | null; userAgent: string | null };

/** Applies the client's answer. Consumes the token first so it can't be replayed. */
export async function applyLink(
  token: string,
  answer:
    | { action: "qualified" }
    | { action: "not_qualified"; reason: NotQualifiedReason; note?: string },
  ctx: Ctx,
) {
  const state = await loadLink(token);
  if (state.status !== "ok") return { ok: false as const, state };
  if (answer.action === "not_qualified" && !NOT_QUALIFIED_REASONS.includes(answer.reason))
    return { ok: false as const, state };

  const admin = createAdminClient();
  // Atomic claim: only one request can flip used_at from null.
  const { data: claimed } = await admin
    .from("verification_tokens")
    .update({
      used_at: new Date().toISOString(),
      used_action: answer.action,
      used_ip: ctx.ip,
      used_user_agent: ctx.userAgent?.slice(0, 300) ?? null,
    })
    .eq("id", state.tokenId)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: false as const, state: await loadLink(token) };

  // The meeting may have moved on (verified in the portal, auto-confirmed): treat as already handled.
  if (state.meeting.state !== "held") return { ok: true as const, alreadyHandled: true };

  const { error } = await admin.rpc("transition_meeting", {
    p_meeting_id: state.meeting.id,
    p_to_state: answer.action === "qualified" ? "client_verified" : "not_qualified",
    p_reason: answer.action === "not_qualified" ? answer.reason : undefined,
    p_note: answer.action === "not_qualified" ? answer.note || undefined : undefined,
    p_actor: "client_user",
    p_actor_id: state.userId,
    p_verified_via: "email_link",
    p_metadata: { ip: ctx.ip, user_agent: ctx.userAgent?.slice(0, 300) ?? null, via: "email_link" },
  });
  if (error) {
    // Release the token so the client can try again.
    await admin
      .from("verification_tokens")
      .update({ used_at: null, used_action: null, used_ip: null, used_user_agent: null })
      .eq("id", state.tokenId);
    console.error("[verify-link] transition failed", error.code, error.message);
    return { ok: false as const, state: await loadLink(token), failed: true as const };
  }

  // Invalidate sibling tokens for this meeting (other approvers' links).
  await admin
    .from("verification_tokens")
    .update({ used_at: new Date().toISOString(), used_action: "superseded" })
    .eq("meeting_id", state.meeting.id)
    .is("used_at", null);

  const { data: meta } = await admin
    .from("meetings")
    .select("agency_id")
    .eq("id", state.meeting.id)
    .single();
  if (meta && answer.action === "not_qualified") {
    await notifyAgency(meta.agency_id, {
      type: "meeting_not_qualified",
      title: `${state.meeting.client?.name}: meeting marked not qualified`,
      body: state.meeting.lead?.full_name ?? undefined,
      href: `/app/meetings?meeting=${state.meeting.id}`,
    });
  }
  return { ok: true as const, alreadyHandled: false };
}

export async function undoLink(token: string) {
  const state = await loadLink(token);
  if (!canUndo(state) || state.status !== "used" || !state.meeting) return { ok: false as const };
  const admin = createAdminClient();
  const { error } = await admin.rpc("undo_client_review", {
    p_meeting_id: state.meeting.id,
    p_actor_id: state.userId,
  });
  if (error) return { ok: false as const };
  await admin
    .from("verification_tokens")
    .update({ used_at: null, used_action: null, used_ip: null, used_user_agent: null })
    .eq("id", state.tokenId);
  await admin
    .from("verification_tokens")
    .update({ used_at: null, used_action: null })
    .eq("meeting_id", state.meeting.id)
    .eq("used_action", "superseded");
  return { ok: true as const };
}
