"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { z } from "zod";
import { fail, fromZod, ok, type ActionResult } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit, RATE_LIMITED_MESSAGE } from "@/server/rate-limit";

const emailSchema = z.email({ error: "Enter a valid email address." }).trim().toLowerCase();
const passwordSchema = z
  .string()
  .min(8, { error: "Use at least 8 characters." })
  .max(72, { error: "Use at most 72 characters." });

/** True when every [key, max, windowSeconds] limit still has room. Keys are scoped per action. */
async function allowed(action: string, limits: [string, number, number][]): Promise<boolean> {
  const results = await Promise.all(limits.map(([key, max, win]) => rateLimit(`auth:${action}:${key}`, max, win)));
  return results.every(Boolean);
}

async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signInWithPassword(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ email: emailSchema, password: z.string().min(1, { error: "Enter your password." }) })
    .safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fromZod(parsed.error);
  const ip = await clientIp();
  if (!(await allowed("signin", [[`ip:${ip}`, 30, 600], [`email:${parsed.data.email}`, 10, 600]]))) return fail(RATE_LIMITED_MESSAGE);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") {
      return fail("Please confirm your email first. Check your inbox for the confirmation link.");
    }
    if (error.status === 429) return fail("Too many attempts. Wait a minute and try again.");
    return fail("Incorrect email or password.");
  }
  redirect(safeNext(form.get("next"), "/after-login"));
}

export async function sendMagicLink(_: unknown, form: FormData): Promise<ActionResult<{ email: string }>> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return fail("Enter a valid email address.", { email: ["Enter a valid email address."] });

  const supabase = await createClient();
  const next = safeNext(form.get("next"), "/after-login");
  if (!(await allowed("magic", [[`ip:${await clientIp()}`, 20, 3600], [`email:${parsed.data}`, 5, 3600]]))) return fail(RATE_LIMITED_MESSAGE);
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      shouldCreateUser: true,
    },
  });
  // Don't reveal whether the email exists. Only surface rate limits.
  if (error?.status === 429) return fail("Too many emails requested. Wait a minute and try again.");
  return ok({ email: parsed.data });
}

export async function signUp(_: unknown, form: FormData): Promise<ActionResult<{ email: string; confirm: boolean }>> {
  const parsed = z
    .object({
      fullName: z.string().trim().min(1, { error: "Enter your name." }).max(80),
      email: emailSchema,
      password: passwordSchema,
    })
    .safeParse({ fullName: form.get("fullName"), email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fromZod(parsed.error);
  if (!(await allowed("signup", [[`ip:${await clientIp()}`, 10, 3600]]))) return fail(RATE_LIMITED_MESSAGE);

  const supabase = await createClient();
  const next = safeNext(form.get("next"), "/onboarding");
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.status === 429) return fail("Too many attempts. Wait a minute and try again.");
    if (error.code === "weak_password") return fail(error.message, { password: [error.message] });
    return fail("We couldn't create your account. Please try again.");
  }
  // If email confirmation is off, the user is signed in immediately.
  if (data.session) redirect(next);
  return ok({ email: parsed.data.email, confirm: true });
}

export async function sendPasswordReset(_: unknown, form: FormData): Promise<ActionResult<{ email: string }>> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return fail("Enter a valid email address.", { email: ["Enter a valid email address."] });
  if (!(await allowed("reset", [[`ip:${await clientIp()}`, 20, 3600], [`email:${parsed.data}`, 5, 3600]]))) return fail(RATE_LIMITED_MESSAGE);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  if (error?.status === 429) return fail("Too many emails requested. Wait a minute and try again.");
  return ok({ email: parsed.data });
}

export async function updatePassword(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(form.get("password"));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid password", { password: [parsed.error.issues[0]?.message ?? ""] });
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password") return fail("Choose a password different from your current one.");
    return fail("Your reset link has expired. Request a new one.");
  }
  redirect("/after-login");
}

export async function signInWithGoogle(form: FormData) {
  const supabase = await createClient();
  const next = safeNext(form.get("next"), "/after-login");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
