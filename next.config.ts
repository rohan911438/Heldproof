import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const onVercel = !!process.env.VERCEL;

const nextConfig: NextConfig = {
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
