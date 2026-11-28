import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache for now: the app is mostly dynamic (per-user data), and
// R2 would need a billing method on Cloudflare. Add r2IncrementalCache later if
// we start caching marketing pages. See https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({});
