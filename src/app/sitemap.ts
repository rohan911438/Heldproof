import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const paths = ["", "/pricing", "/security", "/changelog", "/legal/privacy", "/legal/terms", "/legal/dpa", "/legal/subprocessors", "/signup", "/login"];
  return paths.map((p) => ({ url: `${base}${p}`, changeFrequency: p === "" ? "weekly" : "monthly", priority: p === "" ? 1 : 0.6 }));
}
