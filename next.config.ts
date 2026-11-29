import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const onVercel = !!process.env.VERCEL;

const isDev = process.env.NODE_ENV === "development";
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

/**
 * Content Security Policy. Next.js injects inline bootstrap scripts, so script-src keeps 'unsafe-inline'
 * (a nonce would force every page dynamic and lose static marketing pages). Everything else is locked down.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://vercel.live`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin} ${supabaseOrigin.replace(/^https/, "wss")} https://vercel.live wss://ws-us3.pusher.com${isDev ? " ws:" : ""}`.trim(),
  "frame-src https://vercel.live",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action 'self' ${supabaseOrigin} https://accounts.google.com`,
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Verification and evidence links carry secrets in the path: never leak them via Referer.
      { source: "/(v|e|invite|unsubscribe)/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  // Cache Components are not fully supported on Cloudflare (OpenNext) yet.
  // Re-enable once https://github.com/opennextjs/opennextjs-cloudflare/pull/1318 lands.
  cacheComponents: false,
  poweredByHeader: false,
  // Vercel optimizes images natively; on Cloudflare (no Images binding) they are served as-is.
  images: { unoptimized: !onVercel },
  // Self-hosting with Docker uses the standalone server output.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// Lets `next dev` access Cloudflare bindings locally (not needed on Vercel or in Docker builds).
if (process.env.NODE_ENV === "development" && !onVercel) initOpenNextCloudflareForDev();
