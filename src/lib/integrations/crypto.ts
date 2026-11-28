/**
 * Integration-specific crypto: credential hints and webhook signature checks.
 * AES-GCM encryption and HMAC hex live in @/lib/crypto (Web Crypto; Node + Workers).
 */
import { hmacSha256Hex, timingSafeEqual } from "@/lib/crypto";

export { decryptString as decryptSecret, encryptString as encryptSecret } from "@/lib/crypto";

export const hmacHex = hmacSha256Hex;
export const safeEqual = timingSafeEqual;

const enc = new TextEncoder();

function b64(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(s: string) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** "••••a1b2": the only part of a credential ever shown in the UI. */
export function hint(secret: string) {
  return `••••${secret.trim().slice(-4)}`;
}

export async function hmacB64(key: Uint8Array | string, data: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    typeof key === "string" ? enc.encode(key) : new Uint8Array(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data))));
}

/** Standard Webhooks (Fathom): webhook-id / webhook-timestamp / webhook-signature "v1,<b64>" over `${id}.${ts}.${body}`. */
export async function verifyStandardWebhook(
  headers: Headers,
  body: string,
  secret: string,
  toleranceSec = 300,
  now = Date.now(),
) {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sigs = headers.get("webhook-signature");
  if (!id || !ts || !sigs) return false;
  if (!Number.isFinite(Number(ts)) || Math.abs(now / 1000 - Number(ts)) > toleranceSec)
    return false;
  const key = secret.startsWith("whsec_") ? unb64(secret.slice(6)) : enc.encode(secret);
  const expected = await hmacB64(key, `${id}.${ts}.${body}`);
  return sigs.split(" ").some((s) => {
    const [ver, sig] = s.split(",");
    return ver === "v1" && !!sig && safeEqual(sig, expected);
  });
}

export function randomSecret(bytes = 24) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
