"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Eye, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/primitives";
import type { ActionResult } from "@/lib/action";
import {
  disconnectIntegration,
  replaceApiKey,
  retryDelivery,
  revealSigningSecret,
  sendTestEvent,
  setDefaultClient,
  setSigningSecret,
  syncNow,
} from "../actions";

function useAction() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message);
        onOk?.();
      } else toast.error(r.error);
      router.refresh();
    });
  return { pending, run };
}

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <div className="flex gap-2">
        <Input
          readOnly
          value={value}
          aria-label={label}
          className="h-8 font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          size="sm"
          variant="secondary"
          aria-label={`Copy ${label}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              toast.error("Couldn't copy. Select it and copy manually.");
            }
          }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        </Button>
      </div>
    </div>
  );
}

export function SecretField({ id, provider }: { id: string; provider: string }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [own, setOwn] = useState("");
  const { pending, run } = useAction();
  const [revealing, startReveal] = useTransition();
  return (
    <div className="grid gap-3">
      {secret ? (
        <CopyField label="Signing secret" value={secret} />
      ) : (
        <div className="grid gap-1.5 text-sm">
          <span className="font-medium">Signing secret</span>
          <Button
            size="sm"
            variant="secondary"
            className="w-fit"
            loading={revealing}
            onClick={() =>
              startReveal(async () => {
                const r = await revealSigningSecret(id);
                if (r.ok) setSecret(r.data.secret ?? "");
                else toast.error(r.error);
              })
            }
          >
            <Eye className="size-4" aria-hidden /> Show secret
          </Button>
        </div>
      )}
      <form
        className="grid gap-1.5 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => setSigningSecret(id, own),
            () => {
              setOwn("");
              setSecret(null);
            },
          );
        }}
      >
        <span className="text-muted-foreground text-xs">
          {provider === "fathom"
            ? "Fathom generates its own secret (whsec_…). Paste it here:"
            : "Did the tool generate its own secret? Paste it here instead:"}
        </span>
        <div className="flex gap-2">
          <Input
            type="password"
            autoComplete="off"
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            aria-label="Provider signing secret"
            className="h-8 text-xs"
            placeholder="Paste signing secret"
          />
          <Button
            size="sm"
            type="submit"
            variant="secondary"
            loading={pending}
            disabled={own.trim().length < 16}
          >
            Save
          </Button>
        </div>
      </form>
    </div>
  );
}

export function ApiKeyForm({ id, label }: { id: string; label: string }) {
  const [key, setKey] = useState("");
  const { pending, run } = useAction();
  return (
    <form
      className="grid gap-1.5 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => replaceApiKey(id, key),
          () => setKey(""),
        );
      }}
    >
      <span className="font-medium">Replace {label}</span>
      <div className="flex gap-2">
        <Input
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          aria-label={`New ${label}`}
          placeholder="Paste a new key"
          className="h-8"
        />
        <Button size="sm" type="submit" loading={pending} disabled={key.trim().length < 8}>
          Check & save
        </Button>
      </div>
    </form>
  );
}

export function SyncButton({ id }: { id: string }) {
  const { pending, run } = useAction();
  return (
    <Button
      size="sm"
      variant="secondary"
      className="w-fit"
      loading={pending}
      onClick={() => run(() => syncNow(id))}
    >
      <RotateCw className="size-4" aria-hidden /> Sync now
    </Button>
  );
}

export function TestEventButton({ id }: { id: string }) {
  const { pending, run } = useAction();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={pending}
      onClick={() => run(() => sendTestEvent(id))}
    >
      Send test event
    </Button>
  );
}

export function DefaultClientSelect({
  id,
  value,
  clients,
}: {
  id: string;
  value: string | null;
  clients: { id: string; name: string }[];
}) {
  const { pending, run } = useAction();
  return (
    <select
      aria-label="Default client"
      disabled={pending}
      defaultValue={value ?? ""}
      onChange={(e) => run(() => setDefaultClient(id, e.target.value || null))}
      className="bg-surface h-9 w-full rounded-md border px-2 text-sm"
    >
      <option value="">No default (send to review)</option>
      {clients.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

const TONE = {
  processed: "verified",
  duplicate: "neutral",
  received: "held",
  failed: "danger",
  rejected: "danger",
} as const;
const LABEL = {
  processed: "Processed",
  duplicate: "Duplicate",
  received: "Processing",
  failed: "Failed",
  rejected: "Rejected",
} as const;

export function DeliveryRow({
  d,
  canRetry,
}: {
  d: {
    id: string;
    status: string;
    error: string | null;
    when: string;
    attempts: number;
    provider_event_id: string | null;
  };
  canRetry: boolean;
}) {
  const { pending, run } = useAction();
  const st = d.status as keyof typeof TONE;
  const isTest = d.provider_event_id === "test";
  return (
    <li className="px-4 py-2.5 text-sm">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <Badge tone={TONE[st] ?? "neutral"}>{isTest ? "Test ✓" : (LABEL[st] ?? d.status)}</Badge>
          <span className="text-muted-foreground min-w-0 flex-1 truncate">
            {d.error ??
              (isTest
                ? "Test event received"
                : (d.provider_event_id?.split(":").slice(0, 2).join(" ") ?? ""))}
          </span>
          <span className="text-muted-foreground text-xs whitespace-nowrap">{d.when}</span>
        </summary>
        <div className="text-muted-foreground mt-2 grid gap-2 pl-1 text-xs">
          {d.error && <p className="text-status-danger">{d.error}</p>}
          <p>
            Attempts: {d.attempts}
            {d.provider_event_id && !isTest && (
              <>
                {" "}
                · Event: <span className="font-mono">{d.provider_event_id.slice(0, 120)}</span>
              </>
            )}
          </p>
          {canRetry && d.status === "failed" && (
            <Button
              size="sm"
              variant="secondary"
              className="w-fit"
              loading={pending}
              onClick={() => run(() => retryDelivery(d.id))}
            >
              <RotateCw className="size-3.5" aria-hidden /> Retry
            </Button>
          )}
        </div>
      </details>
    </li>
  );
}

export function DisconnectButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      title={`Disconnect ${label}?`}
      description="Heldproof stops accepting its webhooks and deletes the saved key. Campaigns, events and meetings already imported stay."
      actionLabel="Disconnect"
      danger
      trigger={
        <Button variant="ghost" className="text-status-danger">
          Disconnect
        </Button>
      }
      onConfirm={async () => {
        const r = await disconnectIntegration(id);
        if (r.ok) {
          toast.success(r.message);
          router.push("/app/integrations");
        } else toast.error(r.error);
      }}
    />
  );
}
