"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveReview } from "../actions";

export function ReviewActions({
  id,
  kind,
  candidates,
  clients,
}: {
  id: string;
  kind: string;
  candidates: { id: string; label: string }[];
  clients: { id: string; name: string }[];
}) {
  const [choice, setChoice] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const isClient = kind === "no_client";
  const options = isClient ? clients.map((c) => ({ id: c.id, label: c.name })) : candidates;
  const act = (c: { meetingId?: string; clientId?: string; dismiss?: boolean }) =>
    start(async () => {
      const r = await resolveReview(id, c);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
        aria-label={isClient ? "Client" : "Meeting"}
        className="bg-surface h-9 min-w-0 flex-1 rounded-md border px-2 text-sm"
      >
        <option value="">
          {options.length
            ? isClient
              ? "Choose a client…"
              : "Choose the meeting…"
            : "No meetings around that time"}
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <Button
        size="sm"
        loading={pending}
        disabled={!choice}
        onClick={() => act(isClient ? { clientId: choice } : { meetingId: choice })}
      >
        {isClient ? "Create meeting" : "Mark held"}
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => act({ dismiss: true })}>
        Dismiss
      </Button>
    </div>
  );
}
