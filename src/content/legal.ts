/**
 * Legal page content. Starting templates written in plain English.
 * IMPORTANT: have these reviewed by a lawyer before scaling (see PROMPTS/18 launch checklist).
 */
export type LegalSection = { heading: string; body: (string | string[])[] };
export type LegalDoc = { slug: string; title: string; summary: string; updated: string; sections: LegalSection[] };

const UPDATED = "2026-11-28";

export const SUBPROCESSORS = [
  { name: "Supabase", purpose: "Database, authentication and file storage", location: "South Korea (Seoul, ap-northeast-2)" },
  { name: "Cloudflare", purpose: "Application hosting, CDN and DDoS protection", location: "Global edge network" },
  { name: "Resend", purpose: "Transactional email delivery", location: "United States" },
  { name: "Google (Gemini API)", purpose: "Writing AI weekly report drafts from aggregated metrics", location: "United States" },
  { name: "Lemon Squeezy", purpose: "Subscription billing and payment processing (merchant of record)", location: "United States" },
  { name: "Sentry", purpose: "Error monitoring", location: "United States" },
  { name: "PostHog", purpose: "Product analytics (no lead data)", location: "European Union" },
];

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What we collect, why, and the choices you have.",
    updated: UPDATED,
    sections: [
      {
        heading: "Who we are",
        body: [
          "Heldproof (“we”, “us”) provides software that helps outbound agencies track meetings, collect client verification and send invoices. This policy explains how we handle personal data when you visit our website or use the product.",
          "For data that agencies bring into Heldproof about their own clients and leads, the agency is the controller and we act as a processor. That relationship is covered by our Data Processing Addendum.",
        ],
      },
      {
        heading: "What we collect",
        body: [
          [
            "Account data: your name, work email, password hash and workspace settings.",
            "Customer data: meetings, leads, campaign statistics, evidence and invoices that you or your connected tools send to Heldproof.",
            "Usage data: pages viewed and features used, collected with privacy-friendly analytics.",
            "Billing data: handled by our payment provider; we never see full card numbers.",
          ],
        ],
      },
      {
        heading: "How we use it",
        body: [
          [
            "To provide, secure and improve the service.",
            "To send transactional emails such as invites, verification requests and reports.",
            "To provide support and respond to your requests.",
            "To comply with legal obligations.",
          ],
          "We do not sell personal data. We do not use customer data to train AI models.",
        ],
      },
      {
        heading: "AI features",
        body: ["AI weekly reports are drafted by Google's Gemini API from aggregated metrics we compute. We send numbers and short context, not your full lead lists. Drafts are reviewed by the agency before they are sent."],
      },
      {
        heading: "Retention",
        body: ["We keep customer data for as long as your workspace exists. When you delete your workspace, we delete customer data within 30 days, except where the law requires us to keep records (for example, billing records)."],
      },
      {
        heading: "Your rights",
        body: ["Depending on where you live, you may have the right to access, correct, export or delete your personal data, and to object to certain processing. Email us and we will respond within 30 days."],
      },
      {
        heading: "Contact",
        body: ["Questions about privacy? Email privacy@heldproof.com."],
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms of Service",
    summary: "The agreement between you and Heldproof.",
    updated: UPDATED,
    sections: [
      { heading: "Using Heldproof", body: ["By creating an account you agree to these terms on behalf of yourself and the organisation you represent. You must be at least 18 and authorised to bind that organisation."] },
      {
        heading: "Your account",
        body: ["You are responsible for activity in your workspace and for keeping credentials safe. Tell us right away if you suspect unauthorised access."],
      },
      {
        heading: "Your data",
        body: [
          "You own the data you put into Heldproof. You give us permission to process it only to provide the service. You confirm you have the right to share it with us, including any lead and client data you import.",
          "You can export your data at any time while your account is active.",
        ],
      },
      {
        heading: "Acceptable use",
        body: [["Don't use Heldproof to send spam or to break anti-spam, privacy or consumer-protection laws.", "Don't try to access other customers' data or disrupt the service.", "Don't reverse-engineer the service or resell it without our written permission."]],
      },
      {
        heading: "Plans and payment",
        body: ["Paid plans are billed in advance, monthly or yearly, and renew automatically until cancelled. You can cancel anytime; access continues until the end of the paid period. If a payment fails, the workspace becomes read-only after a 7-day grace period. We never delete data for non-payment without notice."],
      },
      {
        heading: "Third-party tools",
        body: ["Heldproof connects to tools you choose (for example Smartlead, Instantly, Cal.com). Your use of those tools is governed by their terms. We are not responsible for their availability or changes to their APIs."],
      },
      {
        heading: "Disclaimers and liability",
        body: [
          "The service is provided “as is”. Heldproof records what connected tools and people report; it does not guarantee the accuracy of third-party data.",
          "To the extent allowed by law, our total liability for any claim is limited to the amount you paid us in the 12 months before the claim.",
        ],
      },
      { heading: "Changes", body: ["We may update these terms. If changes are material, we'll tell you by email at least 14 days before they take effect."] },
      { heading: "Contact", body: ["Email legal@heldproof.com."] },
    ],
  },
  {
    slug: "dpa",
    title: "Data Processing Addendum",
    summary: "How we process the client and lead data agencies bring into Heldproof.",
    updated: UPDATED,
    sections: [
      { heading: "Roles", body: ["The agency (“Customer”) is the controller of personal data about its clients, client contacts and leads. Heldproof is the processor and processes that data only on the Customer's documented instructions, which are these terms and the Customer's use of the product."] },
      { heading: "Scope", body: [["Categories of data subjects: the Customer's clients' staff, leads and prospects, and the Customer's own users.", "Categories of data: names, business email addresses, job titles, company names, meeting details, recordings links and notes.", "Purpose: tracking meetings, collecting verification, producing reports and invoices."]] },
      {
        heading: "Security",
        body: [["Database-level tenant isolation with row-level security on every table.", "Encryption in transit (TLS) and at rest; integration credentials encrypted with AES-GCM.", "Append-only audit trail of meeting status changes.", "Least-privilege access for staff, with access logged."]],
      },
      { heading: "Sub-processors", body: ["The Customer authorises the sub-processors listed on our sub-processors page. We will give at least 14 days' notice of new sub-processors, during which the Customer may object."] },
      { heading: "Assistance and breaches", body: ["We will help the Customer respond to data-subject requests and will notify the Customer without undue delay, and within 72 hours, after becoming aware of a personal data breach affecting Customer data."] },
      { heading: "Deletion", body: ["On termination we delete Customer data within 30 days unless the law requires otherwise. The Customer can export data before deletion."] },
      { heading: "International transfers", body: ["Where data is transferred outside the Customer's region, we rely on appropriate safeguards such as the EU Standard Contractual Clauses."] },
    ],
  },
];

export function getLegalDoc(slug: string) {
  return LEGAL_DOCS.find((d) => d.slug === slug);
}
