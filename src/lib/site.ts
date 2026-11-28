/** Public base URL of the app, used in emails and links. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export const SUPPORT_EMAIL = "support@heldproof.com";
