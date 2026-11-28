import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Cache Components are not fully supported on Cloudflare (OpenNext) yet.
  // Re-enable once https://github.com/opennextjs/opennextjs-cloudflare/pull/1318 lands.
  cacheComponents: false,
  poweredByHeader: false,
  images: {
    // Cloudflare Images binding not configured (keeps us on the free plan).
    unoptimized: true,
  },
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

// Lets `next dev` access Cloudflare bindings locally.
initOpenNextCloudflareForDev();
