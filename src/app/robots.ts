import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/p/", "/v/", "/invite/", "/api/", "/onboarding", "/after-login"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
