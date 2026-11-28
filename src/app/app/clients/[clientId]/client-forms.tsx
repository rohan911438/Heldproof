"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { formatNumber } from "@/lib/utils";
import type { ActionResult } from "@/lib/action";
import { inviteClientUser, mapCampaign, removeClientMember, revokeInvite, saveBillingRule, updateClientAction } from "../actions";

/** Wrap a form action so success/error toasts fire from the action itself. */
function useToastAction<T>(fn: (prev: unknown, form: FormData) => Promise<ActionResult<T>>, onOk?: () => void) {
  return useActionState(async (prev: ActionResult<T> | null, form: FormData) => {
    const res = await fn(prev, form);
    if (res.ok) {
      toast.success(res.message ?? "Saved");
      onOk?.();
    } else if (!res.fieldErrors) toast.error(res.error);
    return res;
  }, null);
}

type Rule = { model: string; currency: string; price_per_meeting_cents: number; retainer_cents: number; monthly_cap_cents: number | null } | null;

export function BillingRuleForm({ clientId, current }: { clientId: string; current: Rule }) {
  const [model, setModel] = useState(current?.model ?? "per_held");
  const [state, action, pending] = useToastAction(saveBillingRule);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);
  const perMeeting = model !== "retainer";
  const hasRetainer = model === "retainer" || model === "hybrid";
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="clientId" value={clientId} />
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">How do you charge?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { v: "per_held", t: "Per held meeting", d: "Bill when the meeting happens." },
            { v: "per_qualified", t: "Per qualified meeting", d: "Bill only when the client verifies it." },
            { v: "retainer", t: "Monthly retainer", d: "Fixed fee; meetings are tracked as proof." },
            { v: "hybrid", t: "Retainer + per meeting", d: "Base fee plus a bonus per qualified meeting." },
          ].map((o) => (
            <label key={o.v} className="flex cursor-pointer gap-3 rounded-lg border p-3 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft/50">
              <input type="radio" name="model" value={o.v} checked={model === o.v} onChange={() => setModel(o.v)} className="mt-0.5 accent-[var(--accent)]" />
              <span>
                <span className="block font-medium">{o.t}</span>
                <span className="text-xs text-muted-foreground">{o.d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Currency" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue={current?.currency ?? "USD"}>
            {["USD", "EUR", "GBP", "CAD", "AUD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        {perMeeting && (
          <Field label="Price per meeting" htmlFor="price" error={err("price")}>
            <Input id="price" name="price" type="number" min="0" step="1" inputMode="decimal" defaultValue={current?.price_per_meeting_cents ? current.price_per_meeting_cents / 100 : ""} placeholder="250" />
          </Field>
        )}
        {hasRetainer && (
          <Field label="Monthly retainer" htmlFor="retainer" error={err("retainer")}>
            <Input id="retainer" name="retainer" type="number" min="0" step="1" inputMode="decimal" defaultValue={current?.retainer_cents ? current.retainer_cents / 100 : ""} placeholder="3000" />
          </Field>
        )}
        {perMeeting && (
          <Field label="Monthly cap (optional)" htmlFor="cap">
            <Input id="cap" name="cap" type="number" min="0" step="1" defaultValue={current?.monthly_cap_cents ? current.monthly_cap_cents / 100 : ""} />
          </Field>
        )}
        <Field label="Applies from" htmlFor="effectiveFrom" error={err("effectiveFrom")}>
          <Input id="effectiveFrom" name="effectiveFrom" type="date" defaultValue={today} />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          Save rule
        </Button>
      </div>
    </form>
  );
}

export function CampaignMapper({
  clientId,
  campaigns,
  readOnly,
}: {
  clientId: string;
  campaigns: { id: string; name: string; tool: string; mappedTo: string | null; sent: number }[];
  readOnly?: boolean;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const sorted = [...campaigns].sort((a, b) => Number(b.mappedTo === clientId) - Number(a.mappedTo === clientId) || Number(!a.mappedTo) - Number(!b.mappedTo));
  const toggle = (id: string, mapped: boolean) => {
    setPendingId(id);
    startTransition(async () => {
      const res = await mapCampaign(id, mapped ? null : clientId);
      setPendingId(null);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };
  return (
    <ul className="divide-y rounded-lg border">
      {sorted.map((c) => {
        const mapped = c.mappedTo === clientId;
        const elsewhere = c.mappedTo && !mapped;
        return (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{c.name}</p>
              <p className="text-xs text-muted-foreground">
                {c.tool} · {formatNumber(c.sent)} sent{elsewhere && " · mapped to another client"}
              </p>
            </div>
            {!readOnly && (
              <Button size="sm" variant={mapped ? "secondary" : "ghost"} loading={pendingId === c.id} onClick={() => toggle(c.id, mapped)}>
                {mapped ? "Unmap" : elsewhere ? "Move here" : "Map"}
              </Button>
            )}
            {readOnly && mapped && <span className="text-xs text-status-verified">Mapped</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function InviteForm({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useToastAction(inviteClientUser, () => setKey((k) => k + 1));
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);
  return (
    <form key={key} action={action} className="grid gap-3" noValidate>
      <input type="hidden" name="clientId" value={clientId} />
      <Field label="Email" htmlFor="email" error={err("email")}>
        <Input id="email" name="email" type="email" placeholder="jane@client.com" required />
      </Field>
      <Field label="Role" htmlFor="role">
        <NativeSelect id="role" name="role" defaultValue="approver">
          <option value="approver">Approver: can verify and dispute</option>
          <option value="viewer">Viewer: read only</option>
        </NativeSelect>
      </Field>
      <Button type="submit" loading={pending}>
        Send invite
      </Button>
    </form>
  );
}

export function MemberActions({ kind, id, label }: { kind: "member" | "invite"; id: string; label: string }) {
  return (
    <ConfirmDialog
      title={kind === "member" ? "Remove access?" : "Revoke invite?"}
      description={kind === "member" ? `${label} will no longer be able to open the portal or verify meetings.` : `The invite link sent to ${label} will stop working.`}
      actionLabel={kind === "member" ? "Remove" : "Revoke"}
      trigger={
        <Button size="sm" variant="ghost">
          {kind === "member" ? "Remove" : "Revoke"}
        </Button>
      }
      onConfirm={async () => {
        const res = kind === "member" ? await removeClientMember(id) : await revokeInvite(id);
        if (res.ok) toast.success(res.message);
        else toast.error(res.error);
      }}
    />
  );
}

type ClientRow = { id: string; name: string; website: string | null; auto_confirm_days: number; status: string; portal_enabled: boolean; report_recipients: string[] };

export function ClientSettingsForm({ client }: { client: ClientRow }) {
  const [state, action, pending] = useToastAction(updateClientAction);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="clientId" value={client.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name" error={err("name")}>
          <Input id="name" name="name" defaultValue={client.name} />
        </Field>
        <Field label="Website" htmlFor="website" error={err("website")}>
          <Input id="website" name="website" defaultValue={client.website ?? ""} />
        </Field>
        <Field label="Auto-confirm after" htmlFor="autoConfirmDays">
          <NativeSelect id="autoConfirmDays" name="autoConfirmDays" defaultValue={String(client.auto_confirm_days)}>
            {[1, 2, 3, 5, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                {d} day{d === 1 ? "" : "s"}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="status" hint="Archived clients are hidden and don't count toward your plan.">
          <NativeSelect id="status" name="status" defaultValue={client.status}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </Field>
      </div>
      <Field label="Weekly report recipients" htmlFor="reportRecipients" hint="Comma-separated emails. Leave empty to send only to portal users." error={err("reportRecipients")}>
        <Textarea id="reportRecipients" name="reportRecipients" defaultValue={client.report_recipients.join(", ")} className="min-h-16" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="portalEnabled" defaultChecked={client.portal_enabled} className="accent-[var(--accent)]" />
        Client portal enabled
      </label>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
