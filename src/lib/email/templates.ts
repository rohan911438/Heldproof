/**
 * Email templates as plain functions returning { subject, html, text }.
 * Table-based, inline-styled HTML that renders in Gmail/Outlook/Apple Mail,
 * works with images blocked, and stays readable in dark mode.
 * All dynamic values are HTML-escaped.
 */

export type Branding = { name: string; logoUrl?: string | null; color?: string | null };
export type Email = { subject: string; html: string; text: string };

export const HELDPROOF_BRAND: Branding = { name: "Heldproof", color: "#0f7a52" };

export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeColor(c?: string | null) {
  return c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#0f7a52";
}

function button(href: string, label: string, color: string, variant: "solid" | "outline" = "solid") {
  const solid = variant === "solid";
  return `<a href="${esc(href)}" style="display:inline-block;padding:12px 20px;border-radius:8px;font-weight:600;font-size:15px;text-decoration:none;${
    solid ? `background:${color};color:#ffffff;border:1px solid ${color};` : `background:#ffffff;color:#0b0d0c;border:1px solid #d6d6cf;`
  }">${esc(label)}</a>`;
}

function layout(opts: {
  brand: Branding;
  preheader: string;
  body: string;
  footer?: string;
  poweredBy?: boolean;
}) {
  const color = safeColor(opts.brand.color);
  const header = opts.brand.logoUrl
    ? `<img src="${esc(opts.brand.logoUrl)}" alt="${esc(opts.brand.name)}" height="28" style="height:28px;max-width:180px;border:0;display:block">`
    : `<span style="font-size:16px;font-weight:700;color:#0b0d0c">${esc(opts.brand.name)}</span>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(opts.brand.name)}</title></head>
<body style="margin:0;padding:0;background:#f4f4ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0d0c">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4ef"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:4px 4px 16px">${header}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e4e4dd;border-radius:12px;padding:28px 24px;font-size:15px;line-height:1.55">${opts.body}</td></tr>
<tr><td style="padding:16px 8px;font-size:12px;line-height:1.5;color:#6b706b">${opts.footer ?? ""}${
    opts.poweredBy ? `<div style="margin-top:8px">Verified with <a href="https://heldproof.com" style="color:${color}">Heldproof</a></div>` : ""
  }</td></tr>
</table></td></tr></table></body></html>`;
}

function h1(text: string) {
  return `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;font-weight:650">${esc(text)}</h1>`;
}
function p(html: string) {
  return `<p style="margin:0 0 14px">${html}</p>`;
}
function muted(html: string) {
  return `<p style="margin:14px 0 0;font-size:13px;color:#6b706b">${html}</p>`;
}

/* ── Templates ────────────────────────────────────────────────────────────── */

export function teamInviteEmail(o: { agencyName: string; inviterName: string; role: string; url: string }): Email {
  return {
    subject: `${o.inviterName} invited you to ${o.agencyName} on Heldproof`,
    html: layout({
      brand: HELDPROOF_BRAND,
      preheader: `Join ${o.agencyName} as ${o.role}`,
      body:
        h1(`Join ${o.agencyName} on Heldproof`) +
        p(`${esc(o.inviterName)} invited you to join <strong>${esc(o.agencyName)}</strong> as ${esc(o.role)}.`) +
        `<div style="margin:22px 0">${button(o.url, "Accept invite", HELDPROOF_BRAND.color!)}</div>` +
        muted("This invite expires in 7 days. If you weren't expecting it, you can ignore this email."),
    }),
    text: `${o.inviterName} invited you to join ${o.agencyName} on Heldproof as ${o.role}.\n\nAccept: ${o.url}\n\nThis invite expires in 7 days.`,
  };
}

export function clientInviteEmail(o: { brand: Branding; clientName: string; inviterName: string; url: string }): Email {
  const color = safeColor(o.brand.color);
  return {
    subject: `${o.brand.name} shared your meeting results portal`,
    html: layout({
      brand: o.brand,
      preheader: `See every meeting ${o.brand.name} books for ${o.clientName}`,
      poweredBy: true,
      body:
        h1(`Your ${o.clientName} results portal`) +
        p(
          `${esc(o.inviterName)} at <strong>${esc(o.brand.name)}</strong> invited you to a live portal where you can see every meeting booked for ${esc(o.clientName)}, with proof, and confirm which ones were qualified.`,
        ) +
        `<div style="margin:22px 0">${button(o.url, "Open your portal", color)}</div>` +
        muted("This invite expires in 7 days."),
    }),
    text: `${o.inviterName} at ${o.brand.name} invited you to your ${o.clientName} results portal.\n\nOpen: ${o.url}`,
  };
}

export type VerificationItem = {
  leadName: string;
  leadTitle?: string | null;
  company?: string | null;
  when: string;
  evidence?: string | null;
  qualifiedUrl: string;
  notQualifiedUrl: string;
};

export function verificationRequestEmail(o: {
  brand: Branding;
  clientName: string;
  items: VerificationItem[];
  autoConfirmDays: number;
  portalUrl: string;
  reminder?: boolean;
}): Email {
  const color = safeColor(o.brand.color);
  const first = o.items[0]!;
  const who = (i: VerificationItem) =>
    [i.leadName, [i.leadTitle, i.company].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  const subject =
    o.items.length === 1
      ? `${o.reminder ? "Reminder: " : ""}Was your meeting with ${first.leadName}${first.company ? ` (${first.company})` : ""} qualified?`
      : `${o.reminder ? "Reminder: " : ""}${o.items.length} meetings to review for ${o.clientName}`;

  const cards = o.items
    .map(
      (i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;border:1px solid #e4e4dd;border-radius:10px">
<tr><td style="padding:16px">
<div style="font-weight:650">${esc(i.leadName)}</div>
<div style="font-size:13px;color:#6b706b">${esc([i.leadTitle, i.company].filter(Boolean).join(", "))}</div>
<div style="font-size:13px;color:#6b706b;margin-top:4px;font-family:ui-monospace,Menlo,monospace">${esc(i.when)}</div>
${i.evidence ? `<div style="font-size:13px;margin-top:8px;color:#0b0d0c">✓ ${esc(i.evidence)}</div>` : ""}
<div style="margin-top:14px">${button(i.qualifiedUrl, "✓ Qualified", color)}&nbsp;&nbsp;${button(i.notQualifiedUrl, "✗ Not qualified", color, "outline")}</div>
</td></tr></table>`,
    )
    .join("");

  return {
    subject,
    html: layout({
      brand: o.brand,
      preheader: `One click to confirm. ${who(first)}`,
      poweredBy: true,
      footer: `You're receiving this because you review meetings for ${esc(o.clientName)}. <a href="${esc(o.portalUrl)}" style="color:#6b706b">Open portal</a>`,
      body:
        h1(o.items.length === 1 ? "Was this meeting qualified?" : `${o.items.length} meetings to review`) +
        p(`${esc(o.brand.name)} held ${o.items.length === 1 ? "this meeting" : "these meetings"} for ${esc(o.clientName)}. One click is all it takes, no login needed.`) +
        cards +
        muted(
          `If we don't hear back within ${o.autoConfirmDays} day${o.autoConfirmDays === 1 ? "" : "s"}, ${o.items.length === 1 ? "this meeting" : "these meetings"} will be confirmed automatically.`,
        ),
    }),
    text:
      `${subject}\n\n` +
      o.items
        .map((i) => `${who(i)} — ${i.when}\nQualified: ${i.qualifiedUrl}\nNot qualified: ${i.notQualifiedUrl}`)
        .join("\n\n") +
      `\n\nIf we don't hear back within ${o.autoConfirmDays} days, meetings are confirmed automatically.`,
  };
}

export function weeklyReportEmail(o: {
  brand: Branding;
  clientName: string;
  periodLabel: string;
  headline: string;
  stats: { label: string; value: string }[];
  bodyHtml: string;
  bodyText: string;
  portalUrl: string;
}): Email {
  const color = safeColor(o.brand.color);
  const statCells = o.stats
    .map(
      (s) =>
        `<td style="padding:10px;border:1px solid #e4e4dd;border-radius:8px;text-align:left;width:${Math.floor(100 / o.stats.length)}%"><div style="font-size:12px;color:#6b706b">${esc(s.label)}</div><div style="font-size:20px;font-weight:700;font-family:ui-monospace,Menlo,monospace">${esc(s.value)}</div></td>`,
    )
    .join('<td style="width:8px"></td>');
  return {
    subject: `${o.clientName} weekly update: ${o.headline}`,
    html: layout({
      brand: o.brand,
      preheader: o.headline,
      poweredBy: true,
      body:
        `<div style="font-size:12px;color:#6b706b;font-family:ui-monospace,Menlo,monospace;margin-bottom:6px">${esc(o.periodLabel)}</div>` +
        h1(o.headline) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr>${statCells}</tr></table>` +
        `<div style="font-size:15px;line-height:1.6">${o.bodyHtml}</div>` +
        `<div style="margin:22px 0 4px">${button(o.portalUrl, "See all meetings and proof", color)}</div>`,
    }),
    text: `${o.clientName} weekly update (${o.periodLabel})\n${o.headline}\n\n${o.stats.map((s) => `${s.label}: ${s.value}`).join("\n")}\n\n${o.bodyText}\n\nPortal: ${o.portalUrl}`,
  };
}

export function disputeEmail(o: {
  brand: Branding;
  toAgency: boolean;
  leadName: string;
  authorName: string;
  comment: string;
  url: string;
  opened: boolean;
}): Email {
  const brand = o.toAgency ? HELDPROOF_BRAND : o.brand;
  const title = o.opened ? `Dispute opened: meeting with ${o.leadName}` : `New comment on the ${o.leadName} dispute`;
  return {
    subject: title,
    html: layout({
      brand,
      preheader: o.comment.slice(0, 120),
      poweredBy: !o.toAgency,
      body:
        h1(title) +
        p(`<strong>${esc(o.authorName)}</strong> wrote:`) +
        `<blockquote style="margin:0 0 18px;padding:10px 14px;border-left:3px solid #e4e4dd;color:#30332f">${esc(o.comment)}</blockquote>` +
        button(o.url, "View and reply", safeColor(brand.color)),
    }),
    text: `${title}\n\n${o.authorName} wrote:\n${o.comment}\n\nView and reply: ${o.url}`,
  };
}

export function integrationBrokenEmail(o: { provider: string; error: string; url: string }): Email {
  return {
    subject: `Action needed: your ${o.provider} connection stopped syncing`,
    html: layout({
      brand: HELDPROOF_BRAND,
      preheader: "We'll keep retrying, but it needs your attention",
      body:
        h1(`Your ${o.provider} connection needs attention`) +
        p(`We couldn't sync from ${esc(o.provider)} after several tries. No data was lost; we'll catch up as soon as it's fixed.`) +
        `<p style="margin:0 0 18px;padding:10px 14px;background:#fbf3ea;border-radius:8px;font-size:13px">${esc(o.error)}</p>` +
        button(o.url, "Fix connection", HELDPROOF_BRAND.color!),
    }),
    text: `Your ${o.provider} connection stopped syncing.\n\nError: ${o.error}\n\nFix it: ${o.url}`,
  };
}

export function weeklyDigestEmail(o: {
  agencyName: string;
  lines: { label: string; value: string }[];
  attention: string[];
  url: string;
  unsubscribeUrl: string;
}): Email {
  return {
    subject: `Your week at ${o.agencyName}`,
    html: layout({
      brand: HELDPROOF_BRAND,
      preheader: o.lines.map((l) => `${l.label}: ${l.value}`).join(" · "),
      footer: `<a href="${esc(o.unsubscribeUrl)}" style="color:#6b706b">Unsubscribe from weekly digests</a>`,
      body:
        h1(`Your week at ${o.agencyName}`) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${o.lines
          .map(
            (l) =>
              `<tr><td style="padding:6px 0;border-bottom:1px solid #f0f0ea;color:#6b706b">${esc(l.label)}</td><td style="padding:6px 0;border-bottom:1px solid #f0f0ea;text-align:right;font-family:ui-monospace,Menlo,monospace;font-weight:600">${esc(l.value)}</td></tr>`,
          )
          .join("")}</table>` +
        (o.attention.length
          ? p("<strong>Needs your attention</strong>") +
            `<ul style="margin:0 0 18px;padding-left:18px">${o.attention.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`
          : "") +
        button(o.url, "Open Heldproof", HELDPROOF_BRAND.color!),
    }),
    text: `Your week at ${o.agencyName}\n\n${o.lines.map((l) => `${l.label}: ${l.value}`).join("\n")}\n\n${o.attention.join("\n")}\n\n${o.url}\n\nUnsubscribe: ${o.unsubscribeUrl}`,
  };
}

export function lifecycleEmail(o: { heading: string; paragraphs: string[]; cta: { label: string; url: string }; unsubscribeUrl?: string }): Email {
  return {
    subject: o.heading,
    html: layout({
      brand: HELDPROOF_BRAND,
      preheader: o.paragraphs[0] ?? o.heading,
      footer: o.unsubscribeUrl ? `<a href="${esc(o.unsubscribeUrl)}" style="color:#6b706b">Unsubscribe from onboarding emails</a>` : undefined,
      body: h1(o.heading) + o.paragraphs.map((x) => p(esc(x))).join("") + button(o.cta.url, o.cta.label, HELDPROOF_BRAND.color!),
    }),
    text: `${o.heading}\n\n${o.paragraphs.join("\n\n")}\n\n${o.cta.label}: ${o.cta.url}${o.unsubscribeUrl ? `\n\nUnsubscribe from onboarding emails: ${o.unsubscribeUrl}` : ""}`,
  };
}
