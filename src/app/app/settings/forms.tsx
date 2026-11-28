"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action";
import {
  changeMemberRole,
  changePassword,
  deleteWorkspace,
  inviteTeammate,
  leaveWorkspace,
  removeLogo,
  removeMember,
  revokeTeamInvite,
  updateAgency,
  updateEmailPreferences,
  updateProfile,
  updateReportSettings,
  uploadLogo,
} from "./actions";

function useToastAction(
  fn: (prev: unknown, form: FormData) => Promise<ActionResult>,
  onOk?: () => void,
) {
  return useActionState(async (prev: ActionResult | null, form: FormData) => {
    const res = await fn(prev, form);
    if (res.ok) {
      toast.success(res.message ?? "Saved");
      onOk?.();
    } else if (!res.fieldErrors) toast.error(res.error);
    return res;
  }, null);
}
const errOf = (state: ActionResult | null, k: string) =>
  state && !state.ok ? state.fieldErrors?.[k] : undefined;

const TIMEZONES = (() => {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC"];
  }
})();

export function AgencyForm({
  agency,
  disabled,
}: {
  agency: {
    name: string;
    slug: string;
    timezone: string;
    brand_color: string;
    invoice_prefix: string;
  };
  disabled?: boolean;
}) {
  const [state, action, pending] = useToastAction(updateAgency);
  const [color, setColor] = useState(agency.brand_color);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <Field label="Agency name" htmlFor="name" error={errOf(state, "name")}>
          <Input id="name" name="name" defaultValue={agency.name} />
        </Field>
        <Field
          label="Workspace URL"
          htmlFor="slug"
          error={errOf(state, "slug")}
          hint="Changing this changes your client portal links."
        >
          <div className="flex">
            <span className="bg-muted text-muted-foreground inline-flex items-center rounded-l-md border border-r-0 px-2.5 font-mono text-xs">
              /p/
            </span>
            <Input id="slug" name="slug" defaultValue={agency.slug} className="rounded-l-none" />
          </div>
        </Field>
        <Field label="Timezone" htmlFor="timezone" error={errOf(state, "timezone")}>
          <NativeSelect id="timezone" name="timezone" defaultValue={agency.timezone}>
            {!TIMEZONES.includes(agency.timezone) && (
              <option value={agency.timezone}>{agency.timezone}</option>
            )}
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replaceAll("_", " ")}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Invoice number prefix"
          htmlFor="invoicePrefix"
          error={errOf(state, "invoicePrefix")}
          hint="Invoices are numbered PREFIX-2026-0001."
        >
          <Input
            id="invoicePrefix"
            name="invoicePrefix"
            defaultValue={agency.invoice_prefix}
            className="font-mono uppercase"
            maxLength={8}
          />
        </Field>
        <Field
          label="Brand colour"
          htmlFor="brandColor"
          error={errOf(state, "brandColor")}
          hint="Used in the client portal and emails."
        >
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Pick colour"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="bg-surface h-9 w-12 cursor-pointer rounded-md border p-1"
            />
            <Input
              id="brandColor"
              name="brandColor"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="font-mono"
            />
          </div>
        </Field>
      </fieldset>
      {!disabled && (
        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </div>
      )}
    </form>
  );
}

export function LogoForm({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  const [, action, pending] = useToastAction(uploadLogo);
  const [removing, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="bg-muted flex size-16 items-center justify-center overflow-hidden rounded-lg border">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={`${name} logo`} className="size-full object-contain" />
        ) : (
          <span className="text-muted-foreground font-mono text-xs">No logo</span>
        )}
      </div>
      <form action={action} className="flex flex-wrap items-center gap-2">
        <Input
          type="file"
          name="logo"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="h-auto max-w-60 py-1.5"
          aria-label="Logo file"
          required
        />
        <Button type="submit" variant="secondary" loading={pending}>
          Upload
        </Button>
        {logoUrl && (
          <Button
            type="button"
            variant="ghost"
            loading={removing}
            onClick={() =>
              startTransition(async () => {
                const r = await removeLogo();
                if (r.ok) toast.success(r.message);
              })
            }
          >
            Remove
          </Button>
        )}
      </form>
    </div>
  );
}

export function InviteTeammateForm() {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useToastAction(inviteTeammate, () => setKey((k) => k + 1));
  return (
    <form
      key={key}
      action={action}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      noValidate
    >
      <Field label="Email" htmlFor="invite-email" error={errOf(state, "email")} className="flex-1">
        <Input id="invite-email" name="email" type="email" placeholder="teammate@agency.com" />
      </Field>
      <Field label="Role" htmlFor="invite-role" className="sm:w-40">
        <NativeSelect id="invite-role" name="role" defaultValue="member">
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </NativeSelect>
      </Field>
      <Button type="submit" loading={pending} className="sm:mt-6">
        Send invite
      </Button>
    </form>
  );
}

export function MemberRow({
  id,
  role,
  canManage,
}: {
  id: string;
  role: string;
  canManage: boolean;
}) {
  const [pending, startTransition] = useTransition();
  if (!canManage || role === "owner")
    return <span className="text-muted-foreground text-sm capitalize">{role}</span>;
  return (
    <div className="flex items-center justify-end gap-2">
      <NativeSelect
        aria-label="Role"
        defaultValue={role}
        disabled={pending}
        className="h-8 w-28 text-xs"
        onChange={(e) =>
          startTransition(async () => {
            const r = await changeMemberRole(id, e.target.value as "admin" | "member");
            if (r.ok) toast.success(r.message);
            else toast.error(r.error);
          })
        }
      >
        <option value="admin">Admin</option>
        <option value="member">Member</option>
      </NativeSelect>
      <ConfirmDialog
        title="Remove from team?"
        description="They'll lose access to this workspace immediately."
        actionLabel="Remove"
        trigger={
          <Button size="sm" variant="ghost">
            Remove
          </Button>
        }
        onConfirm={async () => {
          const r = await removeMember(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        }}
      />
    </div>
  );
}

export function RevokeInviteButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await revokeTeamInvite(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        })
      }
    >
      Revoke
    </Button>
  );
}

export function DangerZone({ isOwner, slug }: { isOwner: boolean; slug: string }) {
  return isOwner ? (
    <ConfirmDialog
      title="Delete this workspace?"
      description="This permanently deletes every client, meeting, invoice and report in this workspace. It can't be undone."
      actionLabel="Delete workspace"
      confirmText={slug}
      trigger={<Button variant="danger">Delete workspace</Button>}
      onConfirm={async () => {
        const r = await deleteWorkspace(slug);
        if (r && !r.ok) toast.error(r.error);
      }}
    />
  ) : (
    <ConfirmDialog
      title="Leave this workspace?"
      description="You'll lose access until someone invites you again."
      actionLabel="Leave"
      trigger={<Button variant="danger">Leave workspace</Button>}
      onConfirm={async () => {
        const r = await leaveWorkspace();
        if (r && !r.ok) toast.error(r.error);
      }}
    />
  );
}

export function ProfileForm({ fullName, email }: { fullName: string; email: string }) {
  const [state, action, pending] = useToastAction(updateProfile);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Full name" htmlFor="fullName" error={errOf(state, "fullName")}>
        <Input id="fullName" name="fullName" defaultValue={fullName} />
      </Field>
      <Field label="Email" htmlFor="email" hint="Contact support to change your sign-in email.">
        <Input id="email" value={email} disabled readOnly />
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useToastAction(changePassword, () => setKey((k) => k + 1));
  return (
    <form key={key} action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="New password" htmlFor="password" error={errOf(state, "password")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={errOf(state, "confirm")}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" variant="secondary" loading={pending}>
          Change password
        </Button>
      </div>
    </form>
  );
}

export function EmailPrefsForm({
  prefs,
}: {
  prefs: { weekly_digest: boolean; product_updates: boolean; report_copies: boolean };
}) {
  const [, action, pending] = useToastAction(updateEmailPreferences);
  const rows = [
    {
      name: "weekly_digest",
      label: "Weekly digest",
      hint: "Monday summary of every client's numbers.",
    },
    {
      name: "report_copies",
      label: "Copies of client reports",
      hint: "Get a copy when a weekly report is sent to a client.",
    },
    {
      name: "product_updates",
      label: "Product updates",
      hint: "Occasional emails about new features. No marketing spam.",
    },
  ] as const;
  return (
    <form action={action} className="grid gap-3">
      {rows.map((r) => (
        <label key={r.name} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
          <input
            type="checkbox"
            name={r.name}
            defaultChecked={prefs[r.name]}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <span>
            <span className="block font-medium">{r.label}</span>
            <span className="text-muted-foreground text-xs">{r.hint}</span>
          </span>
        </label>
      ))}
      <p className="text-muted-foreground text-xs">Security and invite emails are always sent.</p>
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" loading={pending}>
          Save preferences
        </Button>
      </div>
    </form>
  );
}

export function ReportSettingsForm({
  value,
}: {
  value: { tone: string; signature: string; autoSend: boolean };
}) {
  const [state, action, pending] = useToastAction(updateReportSettings);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Tone"
          htmlFor="tone"
          hint="How the AI drafts sound. Numbers are always exact."
        >
          <NativeSelect id="tone" name="tone" defaultValue={value.tone}>
            <option value="warm">Warm and friendly</option>
            <option value="direct">Short and direct</option>
            <option value="formal">Formal</option>
          </NativeSelect>
        </Field>
        <Field
          label="Signature"
          htmlFor="signature"
          error={errOf(state, "signature")}
          hint="Added to the end of every report."
        >
          <Input
            id="signature"
            name="signature"
            defaultValue={value.signature}
            placeholder="— Sam and the team"
          />
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
        <input
          type="checkbox"
          name="autoSend"
          defaultChecked={value.autoSend}
          className="mt-0.5 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">Send without review</span>
          <span className="text-muted-foreground text-xs">
            Off by default. When on, Friday drafts that pass the number check are sent
            automatically; flagged drafts still wait for you.
          </span>
        </span>
      </label>
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" loading={pending}>
          Save report settings
        </Button>
      </div>
    </form>
  );
}
