"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { Dialog as D } from "radix-ui";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { DialogContent } from "@/components/ui/overlays";
import { createClientAction } from "./actions";

export function NewClientButton({ defaultOpen = false, variant = "primary" }: { defaultOpen?: boolean; variant?: ButtonProps["variant"] }) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof createClientAction>> | null, form: FormData) => {
    const res = await createClientAction(prev, form);
    if (res.ok) {
      toast.success("Client added. Next: set how you bill them.");
      setOpen(false);
      router.push(`/app/clients/${res.data.clientId}?tab=billing`);
    }
    return res;
  }, null);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <Button variant={variant}>
          <Plus /> Add client
        </Button>
      </D.Trigger>
      <DialogContent title="Add a client" description="You can map campaigns and invite them to their portal next.">
        <form action={action} className="grid gap-4" noValidate>
          {state && !state.ok && !state.fieldErrors && (
            <p role="alert" className="rounded-md bg-status-danger/5 px-3 py-2 text-sm text-status-danger">
              {state.error}
            </p>
          )}
          <Field label="Client name" htmlFor="name" error={err("name")}>
            <Input id="name" name="name" required autoFocus placeholder="Acme Inc." />
          </Field>
          <Field label="Website (optional)" htmlFor="website" error={err("website")}>
            <Input id="website" name="website" placeholder="acme.com" />
          </Field>
          <Field label="Auto-confirm after" htmlFor="autoConfirmDays" hint="Held meetings count as verified if the client doesn't respond in time.">
            <NativeSelect id="autoConfirmDays" name="autoConfirmDays" defaultValue="3">
              {[2, 3, 5, 7, 14].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Add client
            </Button>
          </div>
        </form>
      </DialogContent>
    </D.Root>
  );
}
