"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NOT_QUALIFIED_REASONS, type NotQualifiedReason } from "@/lib/ledger/transitions";
import { applyLink, undoLink } from "@/server/verify-link";

async function reqCtx() {
  const h = await headers();
  return {
    ip: h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  };
}

export async function submitAnswer(token: string, form: FormData) {
  const action = form.get("action");
  if (action === "qualified") {
    const res = await applyLink(token, { action: "qualified" }, await reqCtx());
    if (!res.ok && "failed" in res) redirect(`/v/${token}?error=failed`);
  } else if (action === "not_qualified") {
    const reason = String(form.get("reason") ?? "");
    if (!NOT_QUALIFIED_REASONS.includes(reason as NotQualifiedReason))
      redirect(`/v/${token}?a=not_qualified&error=reason`);
    const note = String(form.get("note") ?? "")
      .trim()
      .slice(0, 1000);
    const res = await applyLink(
      token,
      { action: "not_qualified", reason: reason as NotQualifiedReason, note },
      await reqCtx(),
    );
    if (!res.ok && "failed" in res) redirect(`/v/${token}?a=not_qualified&error=failed`);
  }
  redirect(`/v/${token}`);
}

export async function undoAnswer(token: string) {
  const res = await undoLink(token);
  redirect(res.ok ? `/v/${token}?undone=1` : `/v/${token}?undo=failed`);
}
