import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  clientInviteEmail,
  disputeEmail,
  integrationBrokenEmail,
  lifecycleEmail,
  teamInviteEmail,
  verificationRequestEmail,
  weeklyDigestEmail,
  weeklyReportEmail,
  type Email,
} from "@/lib/email/templates";

export const metadata: Metadata = { title: "Email previews" };

const BRAND = { name: "Northwind Growth", color: "#2563eb", logoUrl: null };
const URL = "https://app.heldproof.example";

function samples(): [string, Email][] {
  const item = { leadName: "Maya Chen", leadTitle: "VP Sales", company: "Acme Data", when: "Tue, Nov 18 · 3:00 PM", evidence: "Recording · 31 min", qualifiedUrl: `${URL}/v/x?a=qualified`, notQualifiedUrl: `${URL}/v/x?a=not_qualified` };
  return [
    ["Verification request", verificationRequestEmail({ brand: BRAND, clientName: "Acme Data", items: [item, { ...item, leadName: "Leo Brandt", company: "Fjord Labs" }], autoConfirmDays: 3, portalUrl: URL })],
    ["Verification reminder", verificationRequestEmail({ brand: BRAND, clientName: "Acme Data", items: [item], autoConfirmDays: 3, portalUrl: URL, reminder: true })],
    ["Weekly report", weeklyReportEmail({ brand: BRAND, clientName: "Acme Data", periodLabel: "Nov 17 – Nov 23", headline: "Four meetings held, three already confirmed", stats: [{ label: "Booked", value: "6" }, { label: "Held", value: "4" }, { label: "Qualified", value: "3" }], bodyHtml: "<p>A steady week. Show rate held at 80%, and every held meeting had a recording attached.</p>", bodyText: "A steady week.", portalUrl: URL })],
    ["Client invite", clientInviteEmail({ brand: BRAND, clientName: "Acme Data", inviterName: "Sam", url: URL })],
    ["Team invite", teamInviteEmail({ agencyName: "Northwind Growth", inviterName: "Sam", role: "admin", url: URL })],
    ["Dispute opened (to agency)", disputeEmail({ brand: BRAND, toAgency: true, leadName: "Maya Chen", authorName: "Jane from Acme", comment: "This person had already spoken to our sales team.", url: URL, opened: true })],
    ["Integration broken", integrationBrokenEmail({ provider: "Smartlead", error: "API key rejected (401)", url: URL })],
    ["Weekly digest", weeklyDigestEmail({ agencyName: "Northwind Growth", lines: [{ label: "Meetings booked", value: "18" }, { label: "Meetings held", value: "14" }, { label: "Client-verified", value: "11" }, { label: "Payable now", value: "9" }], attention: ["1 open dispute"], url: URL, unsubscribeUrl: `${URL}/unsubscribe/abc?list=weekly_digest` })],
    ["Lifecycle: welcome", lifecycleEmail({ heading: "Welcome to Heldproof", paragraphs: ["Your workspace is ready.", "Start with the demo data."], cta: { label: "Open your workspace", url: URL }, unsubscribeUrl: `${URL}/unsubscribe/abc?list=product_updates` })],
  ];
}

/** Dev-only gallery of every transactional template (light + dark side by side). */
export default function EmailPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="grid gap-10">
      <div>
        <h1 className="text-xl font-semibold">Email previews</h1>
        <p className="text-sm text-muted-foreground">Development only. Sample data; each template shown in a light and a dark mail client.</p>
      </div>
      {samples().map(([name, email]) => (
        <section key={name} className="grid gap-3">
          <div>
            <h2 className="font-medium">{name}</h2>
            <p className="text-sm text-muted-foreground">Subject: {email.subject}</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {(["light", "dark"] as const).map((scheme) => (
              <iframe
                key={scheme}
                title={`${name} (${scheme})`}
                srcDoc={scheme === "dark" ? email.html.replace("<head>", '<head><meta name="color-scheme" content="dark"><style>html{filter:invert(1) hue-rotate(180deg)}img{filter:invert(1) hue-rotate(180deg)}</style>') : email.html}
                className="h-[560px] w-full rounded-lg border bg-white"
              />
            ))}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">Plain-text version</summary>
            <pre className="mt-2 overflow-x-auto rounded-md border bg-surface p-3 text-xs whitespace-pre-wrap">{email.text}</pre>
          </details>
        </section>
      ))}
    </div>
  );
}
