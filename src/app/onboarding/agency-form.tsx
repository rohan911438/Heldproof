"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { slugify } from "@/lib/utils";
import { createAgency } from "./actions";

const TOOLS = [
  { value: "smartlead", label: "Smartlead" },
  { value: "instantly", label: "Instantly" },
  { value: "heyreach", label: "HeyReach" },
  { value: "emailbison", label: "EmailBison" },
  { value: "other", label: "Other" },
];

export function AgencyForm() {
  const [state, action, pending] = useActionState(createAgency, null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [timezone, setTimezone] = useState("UTC");

  useEffect(() => {
    try {
      // Browser timezone is only known after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    } catch {
      /* keep UTC */
    }
  }, []);

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);

  return (
    <form action={action} className="grid gap-5" noValidate>
      {state && !state.ok && !state.fieldErrors && (
        <p role="alert" className="rounded-md border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-sm text-status-danger">
          {state.error}
        </p>
      )}
      <Field label="Agency name" htmlFor="name" error={err("name")}>
        <Input
          id="name"
          name="name"
          required
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          placeholder="Northwind Outbound"
        />
      </Field>
      <Field
        label="Workspace URL"
        htmlFor="slug"
        hint="Used in your client portal links. You can change it later."
        error={err("slug")}
      >
        <div className="flex items-center rounded-md border bg-muted/50 pl-3 text-sm text-muted-foreground focus-within:border-accent">
          <span className="font-mono text-xs">heldproof.com/p/</span>
          <Input
            id="slug"
            name="slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            className="border-0 shadow-none focus-visible:ring-0"
          />
        </div>
      </Field>
      <input type="hidden" name="timezone" value={timezone} />

      <fieldset className="grid gap-4 rounded-lg border bg-muted/30 p-4">
        <legend className="px-1 text-[13px] font-medium">A bit about you (optional, helps us set things up)</legend>
        <Field label="How many clients do you run outbound for?" htmlFor="clientCount">
          <NativeSelect id="clientCount" name="clientCount" defaultValue="">
            <option value="">Choose…</option>
            <option value="1-3">1–3</option>
            <option value="4-10">4–10</option>
            <option value="11-20">11–20</option>
            <option value="20+">More than 20</option>
          </NativeSelect>
        </Field>
        <div className="grid gap-2">
          <span className="text-[13px] font-medium">Which sending tools do you use?</span>
          <div className="flex flex-wrap gap-2">
            {TOOLS.map((t) => (
              <label
                key={t.value}
                className="flex cursor-pointer items-center gap-2 rounded-md border bg-surface px-3 py-1.5 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
              >
                <input type="checkbox" name="tools" value={t.value} className="accent-[var(--accent)]" />
                {t.label}
              </label>
            ))}
          </div>
        </div>
        <Field label="How do you charge clients?" htmlFor="pricingModel">
          <NativeSelect id="pricingModel" name="pricingModel" defaultValue="">
            <option value="">Choose…</option>
            <option value="per_meeting">Per meeting</option>
            <option value="retainer">Monthly retainer</option>
            <option value="hybrid">Retainer + per meeting</option>
            <option value="unsure">Not sure yet</option>
          </NativeSelect>
        </Field>
      </fieldset>

      <Button type="submit" size="lg" loading={pending} className="w-full">
        Create workspace
      </Button>
    </form>
  );
}
