import type { Metadata } from "next";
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
