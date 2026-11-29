import type { Metadata } from "next";
import { Download } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { requireAgency } from "@/server/auth";
import { reportSettings } from "@/server/reports";
import { AgencyForm, DangerZone, LogoForm, ReportSettingsForm } from "./forms";

export const metadata: Metadata = { title: "Workspace settings" };

export default async function WorkspaceSettingsPage() {
  const { agency, role } = await requireAgency();
  const isAdmin = role !== "member";
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Shown to your clients in their portal and emails."
                : "Only admins can change workspace settings."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <AgencyForm agency={agency} disabled={!isAdmin} />
        </CardContent>
      </Card>
      {isAdmin && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Logo</CardTitle>
              <CardDescription>
                Square works best. PNG, JPG, SVG or WebP, up to 1 MB.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <LogoForm logoUrl={agency.logo_url} name={agency.name} />
          </CardContent>
        </Card>
      )}
      {isAdmin && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Weekly reports</CardTitle>
              <CardDescription>
                Drafts are written every Friday from your real numbers.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ReportSettingsForm value={reportSettings(agency.settings)} />
          </CardContent>
        </Card>
      )}
      {isAdmin && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Export your data</CardTitle>
              <CardDescription>Download everything in this workspace as CSV. Your data is always yours to take.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(["meetings", "events", "invoices", "leads"] as const).map((d) => (
              <a
                key={d}
                href={`/api/export/${d}`}
                download
                className="inline-flex h-9 items-center gap-2 rounded-md border bg-surface px-4 text-sm font-medium capitalize hover:bg-muted"
              >
                <Download className="size-4" aria-hidden /> {d}
              </a>
            ))}
          </CardContent>
        </Card>
      )}
      <Card className="border-status-danger/30">
        <CardHeader>
          <div>
            <CardTitle className="text-status-danger">
              {role === "owner" ? "Delete workspace" : "Leave workspace"}
            </CardTitle>
            <CardDescription>
              {role === "owner"
                ? "Permanently delete this workspace and everything in it. Export anything you need first."
                : "Remove yourself from this workspace."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <DangerZone isOwner={role === "owner"} slug={agency.slug} />
        </CardContent>
      </Card>
    </div>
  );
}
