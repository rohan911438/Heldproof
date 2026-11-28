import { z } from "zod";

/**
 * Environment validation.
 * Public vars are inlined into the browser bundle by Next.js, so they must be
 * referenced explicitly (process.env.NEXT_PUBLIC_X) for the inlining to work.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1).optional(),
  /** Encrypts integration credentials at rest. Falls back to a key derived from the secret key. */
  CREDENTIALS_ENCRYPTION_KEY: z.string().min(16).optional(),
  /** Protects /api/cron/* endpoints. */
  CRON_SECRET: z.string().min(16).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).default("Heldproof <notifications@heldproof.com>"),
  EMAIL_DAILY_LIMIT: z.coerce.number().int().positive().default(95),
  LEMONSQUEEZY_API_KEY: z.string().optional(),
  LEMONSQUEEZY_WEBHOOK_SECRET: z.string().optional(),
  LEMONSQUEEZY_STORE_ID: z.string().optional(),
  ADMIN_EMAILS: z.string().default(""),
});

function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
}

export function getPublicEnv() {
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      `Missing or invalid public environment variables:\n${formatIssues(parsed.error)}\nSee .env.example.`,
    );
  }
  return parsed.data;
}

/** Server-only secrets. Never call this from client components. */
export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }
  const e = process.env;
  const parsed = serverSchema.safeParse({
    SUPABASE_SECRET_KEY: e.SUPABASE_SECRET_KEY,
    GEMINI_API_KEY: e.GEMINI_API_KEY || undefined,
    DATABASE_URL: e.DATABASE_URL || undefined,
    CREDENTIALS_ENCRYPTION_KEY: e.CREDENTIALS_ENCRYPTION_KEY || undefined,
    CRON_SECRET: e.CRON_SECRET || undefined,
    RESEND_API_KEY: e.RESEND_API_KEY || undefined,
    EMAIL_FROM: e.EMAIL_FROM || undefined,
    EMAIL_DAILY_LIMIT: e.EMAIL_DAILY_LIMIT || undefined,
    LEMONSQUEEZY_API_KEY: e.LEMONSQUEEZY_API_KEY || undefined,
    LEMONSQUEEZY_WEBHOOK_SECRET: e.LEMONSQUEEZY_WEBHOOK_SECRET || undefined,
    LEMONSQUEEZY_STORE_ID: e.LEMONSQUEEZY_STORE_ID || undefined,
    ADMIN_EMAILS: e.ADMIN_EMAILS || undefined,
  });
  if (!parsed.success) {
    throw new Error(
      `Missing or invalid server environment variables:\n${formatIssues(parsed.error)}\nSee .env.example.`,
    );
  }
  return { ...getPublicEnv(), ...parsed.data };
}
