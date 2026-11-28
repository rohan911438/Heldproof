import type { Metadata } from "next";
import { FlaskConical } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { DemoDataButton, SimulateActivityButton } from "../../demo-button";
import { RemoveDemoButton } from "./remove-demo";

export const metadata: Metadata = { title: "Demo data" };

export default async function DemoSettingsPage() {
  const ctx = await requireAgency();
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [clients, meetings] = await Promise.all([
    supabase.from("clients").select("id", head).eq("agency_id", ctx.agency.id).eq("is_demo", true),
    supabase.from("meetings").select("id", head).eq("agency_id", ctx.agency.id).eq("is_demo", true),
  ]);
  const loaded = (clients.count ?? 0) > 0;
  const isAdmin = ctx.role !== "member";

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="text-accent size-4" aria-hidden /> Demo data
          </CardTitle>
          <CardDescription>
            Realistic sample clients and meetings so you can explore every feature. Nothing is ever
            emailed for demo data, and it never counts toward your plan.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="bg-muted/40 rounded-lg border p-4 text-sm">
          {loaded ? (
            <p>
              <span className="font-medium">Loaded:</span> {clients.count} demo clients and{" "}
              {meetings.count} demo meetings.
            </p>
          ) : (
            <p className="text-muted-foreground">No demo data in this workspace.</p>
          )}
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            {loaded ? (
              <>
                <SimulateActivityButton />
                <RemoveDemoButton />
              </>
            ) : (
              <DemoDataButton />
            )}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Only admins can load or remove demo data.</p>
        )}
      </CardContent>
    </Card>
  );
}
