import type { Metadata } from "next";
import Link from "next/link";
import { Eye } from "lucide-react";
import { effectivePlan } from "@/lib/billing/plans";
import { createClient } from "@/lib/supabase/server";
import { requirePortal } from "@/server/auth";
import { PortalNav } from "./portal-nav";

export async function generateMetadata({
  params,
}: LayoutProps<"/p/[agencySlug]/[clientSlug]">): Promise<Metadata> {
  const { agencySlug, clientSlug } = await params;
  const ctx = await requirePortal(agencySlug, clientSlug);
  return {
    title: { absolute: `${ctx.client.name} · ${ctx.agency.name}` },
    robots: { index: false, follow: false },
  };
}

export default async function PortalLayout({
  children,
  params,
}: LayoutProps<"/p/[agencySlug]/[clientSlug]">) {
  const { agencySlug, clientSlug } = await params;
  const ctx = await requirePortal(agencySlug, clientSlug);
  const supabase = await createClient();
  const { data: agencyPlan } = await supabase
    .from("agencies")
    .select("plan, plan_status, trial_ends_at")
    .eq("id", ctx.agency.id)
    .maybeSingle();
  const hideBadge = agencyPlan
    ? effectivePlan(agencyPlan as Parameters<typeof effectivePlan>[0]) === "scale"
    : false;
  const base = `/p/${agencySlug}/${clientSlug}`;
  const brand = ctx.agency.brand_color || "#0f7a52";

  return (
    <div
      className="bg-background min-h-dvh"
      style={{ ["--brand" as string]: brand } as React.CSSProperties}
    >
      {ctx.role === "agency" && (
        <div role="region" aria-label="Preview notice" className="bg-foreground text-background flex items-center justify-center gap-2 px-4 py-2 text-center text-xs">
          <Eye className="size-3.5" aria-hidden /> Preview: this is what {ctx.client.name} sees.
          <Link href={`/app/clients`} className="underline underline-offset-2">
            Back to Heldproof
          </Link>
        </div>
      )}
      <header className="bg-surface border-b">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-4">
          {ctx.agency.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ctx.agency.logo_url} alt="" className="size-8 rounded-md object-contain" />
          ) : (
            <span
              className="inline-flex size-8 items-center justify-center rounded-md text-sm font-semibold text-white"
              style={{ background: brand }}
            >
              {ctx.agency.name.slice(0, 1)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm leading-tight font-semibold">{ctx.agency.name}</p>
            <p className="text-muted-foreground truncate text-xs">Meetings for {ctx.client.name}</p>
          </div>
        </div>
        <PortalNav base={base} />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">{children}</main>
      {!hideBadge && (
        <footer className="text-muted-foreground pb-8 text-center text-xs">
          Verified with Heldproof
        </footer>
      )}
    </div>
  );
}
