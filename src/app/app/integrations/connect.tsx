"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlays";
import type { ProviderId } from "@/lib/integrations/types";
import { connectIntegration } from "./actions";

export function ConnectButton({
  provider,
  name,
  keyLabel,
  keyHelp,
  again,
}: {
  provider: ProviderId;
  name: string;
  keyLabel?: string;
  keyHelp?: string;
  again?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const connect = () =>
    startTransition(async () => {
      setError(null);
      const r = await connectIntegration({ provider, apiKey: keyLabel ? key : undefined });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message, { description: r.data.message });
      setOpen(false);
      setKey("");
      router.push(`/app/integrations/${r.data.id}`);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={again ? "ghost" : "secondary"}>
          {again ? "Add another" : "Connect"}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={`Connect ${name}`}
        description={
          keyLabel
            ? "We check the key live, then pull your campaigns."
            : "We'll create a private webhook URL and signing secret for you."
        }
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            connect();
          }}
        >
          {keyLabel && (
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">{keyLabel}</span>
              <Input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Paste the key"
                autoFocus
                aria-invalid={!!error}
              />
              {keyHelp && <span className="text-muted-foreground text-xs">{keyHelp}</span>}
            </label>
          )}
          {error && (
            <p
              role="alert"
              className="border-status-danger/30 bg-status-danger/5 text-status-danger rounded-md border px-3 py-2 text-sm"
            >
              {error}
            </p>
          )}
          <p className="text-muted-foreground flex items-start gap-2 text-xs">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Keys are encrypted at rest and never shown again (only the last 4 characters). Heldproof
            only reads data.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending} disabled={!!keyLabel && key.trim().length < 8}>
              {keyLabel ? "Check & connect" : "Create webhook"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
