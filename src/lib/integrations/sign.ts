import { hmacB64, hmacHex } from "./crypto";
import type { ProviderId } from "./types";

/** Produce the headers each provider would send for `body`, signed with `secret` (test events + unit tests). */
export async function signLikeProvider(
  provider: ProviderId,
  secret: string,
  body: string,
  now = Date.now(),
): Promise<Record<string, string>> {
  const ts = Math.floor(now / 1000);
  switch (provider) {
    case "calcom":
      return { "x-cal-signature-256": await hmacHex(secret, body) };
    case "calendly":
      return {
        "calendly-webhook-signature": `t=${ts},v1=${await hmacHex(secret, `${ts}.${body}`)}`,
      };
    case "fireflies":
      return { "x-hub-signature": `sha256=${await hmacHex(secret, body)}` };
    case "fathom": {
      const id = `msg_test_${ts}`;
      const key = secret.startsWith("whsec_")
        ? Uint8Array.from(atob(secret.slice(6)), (c) => c.charCodeAt(0))
        : secret;
      return {
        "webhook-id": id,
        "webhook-timestamp": String(ts),
        "webhook-signature": `v1,${await hmacB64(key, `${id}.${ts}.${body}`)}`,
      };
    }
    default:
      return {};
  }
}

export const TEST_MARKER = "heldproof_test";
export function isTestBody(body: string) {
  try {
    return (JSON.parse(body) as Record<string, unknown>)?.[TEST_MARKER] === true;
  } catch {
    return false;
  }
}
