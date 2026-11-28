import "server-only";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type PDFImage,
} from "pdf-lib";
import type { InvoiceFull } from "./billing";

/** Standard PDF fonts only support WinAnsi; map common Unicode punctuation and drop the rest. */
export function pdfSafe(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/·/g, "|")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7e -ÿ]/g, "");
}

const money = (cents: number, currency: string) =>
  pdfSafe(
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(cents / 100),
  );
const date = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(iso))
    : "-";

function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1]!, 16) : 0x0f7a52;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function truncate(text: string, font: PDFFont, size: number, max: number) {
  let t = text;
  while (t.length > 1 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -2);
  return t === text ? t : `${t.trimEnd()}...`;
}

async function loadLogo(doc: PDFDocument, url: string | null): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > 1_500_000) return null;
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes);
    return null; // SVG / WebP aren't supported by pdf-lib; the name is shown instead.
  } catch {
    return null;
  }
}

export async function renderInvoicePdf(
  full: InvoiceFull,
  evidenceUrl: string,
): Promise<Uint8Array> {
  const { invoice, client, agency, lines } = full;
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`${invoice.number} - ${client.name}`));
  doc.setAuthor(pdfSafe(agency.name));
  doc.setCreator("Heldproof");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const brand = hexToRgb(agency.brand_color);
  const ink = rgb(0.1, 0.11, 0.1);
  const muted = rgb(0.42, 0.44, 0.42);
  const line = rgb(0.89, 0.89, 0.87);
  const W = 595.28;
  const H = 841.89;
  const M = 48;
  const logo = await loadLogo(doc, agency.logo_url);

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (
    s: string,
    x: number,
    yy: number,
    o: {
      size?: number;
      f?: PDFFont;
      color?: ReturnType<typeof rgb>;
      max?: number;
      right?: boolean;
    } = {},
  ) => {
    const size = o.size ?? 10;
    const f = o.f ?? font;
    let t = pdfSafe(s);
    if (o.max) t = truncate(t, f, size, o.max);
    const xx = o.right ? x - f.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y: yy, size, font: f, color: o.color ?? ink });
  };
  const newPage = () => {
    page = doc.addPage([W, H]);
    y = H - M;
  };
  const ensure = (h: number) => {
    if (y - h < M + 20) newPage();
  };

  // Header
  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: brand });
  if (logo) {
    const s = logo.scaleToFit(120, 40);
    page.drawImage(logo, { x: M, y: y - s.height + 6, width: s.width, height: s.height });
  } else text(agency.name, M, y - 10, { size: 16, f: bold });
  text("INVOICE", W - M, y - 4, { size: 20, f: bold, right: true, color: brand });
  text(invoice.number, W - M, y - 22, { size: 10, right: true, color: muted });
  y -= 64;

  text("Bill to", M, y, { size: 8, color: muted });
  text("From", W / 2, y, { size: 8, color: muted });
  y -= 14;
  text(client.name, M, y, { size: 11, f: bold });
  text(agency.name, W / 2, y, { size: 11, f: bold });
  y -= 24;
  const meta: [string, string][] = [
    ["Period", `${date(invoice.period_start)} - ${date(invoice.period_end)}`],
    ["Issued", date(invoice.sent_at ?? invoice.created_at)],
    ["Status", invoice.status === "void" ? "VOID" : invoice.status === "paid" ? "Paid" : "Due"],
  ];
  for (const [k, v] of meta) {
    text(k, M, y, { size: 9, color: muted });
    text(v, M + 70, y, { size: 9 });
    y -= 13;
  }
  y -= 14;

  // Line items
  const colAmount = W - M;
  page.drawLine({
    start: { x: M, y: y + 4 },
    end: { x: W - M, y: y + 4 },
    thickness: 0.75,
    color: line,
  });
  y -= 10;
  text("Description", M, y, { size: 8, f: bold, color: muted });
  text("Amount", colAmount, y, { size: 8, f: bold, color: muted, right: true });
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.75, color: line });
  y -= 16;
  for (const l of lines) {
    ensure(20);
    text(l.description, M, y, { size: 10, max: W - 2 * M - 110 });
    text(money(l.amount_cents, invoice.currency), colAmount, y, { size: 10, right: true });
    y -= 18;
  }
  ensure(60);
  page.drawLine({
    start: { x: W / 2, y: y + 6 },
    end: { x: W - M, y: y + 6 },
    thickness: 0.75,
    color: line,
  });
  y -= 12;
  text("Total", W / 2, y, { size: 11, f: bold });
  text(money(invoice.subtotal_cents, invoice.currency), colAmount, y, {
    size: 13,
    f: bold,
    right: true,
  });
  y -= 30;
  if (invoice.notes) {
    ensure(40);
    text("Notes", M, y, { size: 8, color: muted });
    y -= 13;
    for (const chunk of pdfSafe(invoice.notes).match(/.{1,95}(\s|$)/g) ?? []) {
      ensure(14);
      text(chunk.trim(), M, y, { size: 9 });
      y -= 12;
    }
    y -= 10;
  }
  ensure(30);
  text("Proof for every meeting line:", M, y, { size: 9, color: muted });
  text(evidenceUrl, M + 132, y, { size: 9, color: brand, max: W - 2 * M - 132 });

  // Evidence appendix
  const meetingLines = lines.filter((l) => l.meeting);
  if (meetingLines.length) {
    newPage();
    text("Evidence appendix", M, y, { size: 14, f: bold });
    y -= 16;
    text(`Proof for each meeting on ${invoice.number}.`, M, y, { size: 9, color: muted });
    y -= 24;
    for (const l of meetingLines) {
      const m = l.meeting!;
      const ev = m.evidence.map((e) => e.title || e.kind.replaceAll("_", " "));
      ensure(70 + ev.length * 11);
      text(m.lead?.full_name || m.lead?.email || "Meeting", M, y, { size: 10, f: bold, max: 300 });
      text(money(l.amount_cents, invoice.currency), colAmount, y, { size: 10, right: true });
      y -= 13;
      text([m.lead?.title, m.lead?.company].filter(Boolean).join(", ") || "-", M, y, {
        size: 9,
        color: muted,
        max: 400,
      });
      y -= 13;
      text(`Scheduled ${date(m.scheduled_for)}   |   Held ${date(m.held_at)}`, M, y, { size: 9 });
      y -= 12;
      const via =
        m.verified_via === "auto_confirm"
          ? " (auto-confirmed: no client response in time)"
          : m.verified_via === "email_link"
            ? " via email link"
            : m.verified_via === "portal"
              ? " via client portal"
              : m.verified_via
                ? ` via ${m.verified_via.replaceAll("_", " ")}`
                : "";
      text(
        m.verified_at
          ? `Verified ${date(m.verified_at)}${m.verifierName ? ` by ${m.verifierName}` : ""}${via}`
          : "Billed as held (per held meeting)",
        M,
        y,
        { size: 9 },
      );
      y -= 12;
      text(ev.length ? `Evidence: ${ev.join(", ")}` : "Evidence: none attached", M, y, {
        size: 9,
        color: ev.length ? ink : muted,
        max: W - 2 * M,
      });
      y -= 10;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: line });
      y -= 16;
    }
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawText(pdfSafe(`${invoice.number}  |  Page ${i + 1} of ${pages.length}`), {
      x: M,
      y: 24,
      size: 8,
      font,
      color: muted,
    });
  });
  return doc.save();
}
