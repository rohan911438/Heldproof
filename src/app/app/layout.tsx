import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMemberships, requireAgency } from "@/server/auth";
import { Sidebar } from "./sidebar";
import { CommandSearch, NotificationsBell, UserMenu } from "./topbar";
import { TrialBadge } from "./trial-badge";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Heldproof" }, robots: { index: false } };

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const { user, agency } = await requireAgency();
  const supabase = await createClient();
  const [{ agencies }, profile, notifications, demo, openDisputes] = await Promise.all([
    getMemberships(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("notifications")
      .select("id, title, body, href, read_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("is_demo", true),
    supabase.from("disputes").select("id", { count: "exact", head: true }).eq("agency_id", agency.id).eq("status", "open"),
  ]);

  const hasDemo = (demo.count ?? 0) > 0;

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Sidebar
        current={agency}
        agencies={agencies.map((a) => a.agency)}
        badges={{ "/app/meetings": openDisputes.count ?? 0 }}
        footer={<TrialBadge agency={agency} />}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <CommandSearch />
          <div className="ml-auto flex items-center gap-1">
            <NotificationsBell items={notifications.data ?? []} />
            <UserMenu name={profile.data?.full_name ?? ""} email={user.email} />
          </div>
        </header>
        {hasDemo && (
          <div role="region" aria-label="Demo data notice" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-accent-soft px-4 py-2 text-sm sm:px-6">
            <span className="flex items-center gap-2 font-medium text-accent">
              <FlaskConical className="size-4" aria-hidden /> You&apos;re viewing demo data.
            </span>
            <span className="text-muted-foreground">Everything works, so click around. Nothing is sent to real people.</span>
            <span className="ml-auto flex gap-3">
              <Link href="/app/integrations" className="font-medium text-accent hover:underline">
                Connect your tools
              </Link>
              <Link href="/app/settings/demo" className="text-muted-foreground hover:text-foreground">
                Remove demo data
              </Link>
            </span>
          </div>
        )}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
