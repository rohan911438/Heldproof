/**
 * Public base URL of the app, used in emails and links.
 * Order: explicit NEXT_PUBLIC_SITE_URL → Vercel production URL → Vercel deployment URL → localhost.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;
  return "http://localhost:3000";
}

export const SUPPORT_EMAIL = "support@heldproof.com";
