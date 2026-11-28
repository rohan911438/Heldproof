"use client";

import { useActionState, useState } from "react";
import { Dialog as D } from "radix-ui";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { DialogContent } from "@/components/ui/overlays";
import { createManualMeeting } from "./actions";

export function AddMeetingButton({ clients }: { clients: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof createManualMeeting>> | null, form: FormData) => {
    const res = await createManualMeeting(prev, form);
    if (res.ok) {
      toast.success("Meeting added");
      setOpen(false);
    }
    return res;
  }, null);
  const [when, setWhen] = useState("");
  const duplicate = state && !state.ok && state.fieldErrors?.duplicate;
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <Button>
          <Plus /> Add meeting
        </Button>
      </D.Trigger>
      <DialogContent title="Add a meeting" description="For bookings made outside your connected tools.">
        <form action={action} className="grid gap-4" noValidate>
          {state && !state.ok && (
            <p role="alert" className={duplicate ? "rounded-md bg-status-warning/10 px-3 py-2 text-sm text-status-warning" : "rounded-md bg-status-danger/5 px-3 py-2 text-sm text-status-danger"}>
              {state.error}
            </p>
          )}
          {duplicate && <input type="hidden" name="allowDuplicate" value="true" />}
          <Field label="Client" htmlFor="clientId" error={err("clientId")}>
            <NativeSelect id="clientId" name="clientId" required defaultValue={clients.length === 1 ? clients[0]!.id : ""}>
              <option value="" disabled>
                Choose a client…
              </option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Attendee name" htmlFor="leadName" error={err("leadName")}>
              <Input id="leadName" name="leadName" required />
            </Field>
            <Field label="Attendee email" htmlFor="leadEmail" error={err("leadEmail")}>
              <Input id="leadEmail" name="leadEmail" type="email" required />
            </Field>
            <Field label="Title (optional)" htmlFor="leadTitle">
              <Input id="leadTitle" name="leadTitle" placeholder="VP Sales" />
            </Field>
            <Field label="Company (optional)" htmlFor="company">
              <Input id="company" name="company" />
            </Field>
            <Field label="Date and time" htmlFor="when" error={err("scheduledFor")}>
              <Input id="when" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
            </Field>
            <Field label="Duration" htmlFor="duration">
              <NativeSelect id="duration" name="duration" defaultValue="30">
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </NativeSelect>
            </Field>
          </div>
          <input type="hidden" name="scheduledFor" value={when ? new Date(when).toISOString() : ""} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {duplicate ? "Add anyway" : "Add meeting"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </D.Root>
  );
}
