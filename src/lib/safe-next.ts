/**
 * Only same-origin paths are allowed as post-auth redirect targets.
 * Rejects absolute URLs, protocol-relative "//host" and "/\host" (browsers treat "\" as "/").
 */
export function safeNext(next: unknown, fallback = "/after-login"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
