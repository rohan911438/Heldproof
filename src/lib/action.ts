import { z } from "zod";

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: FieldErrors): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

export function fromZod(error: z.ZodError): ActionResult<never> {
  return fail("Please fix the highlighted fields.", z.flattenError(error).fieldErrors as FieldErrors);
}

type PgLikeError = { code?: string; message?: string; details?: string | null };

/**
 * Turns a Supabase/Postgres error into a message that's safe and helpful to show.
 * Our SQL functions raise friendly messages with specific error codes.
 */
export function userMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!err) return fallback;
  if (err instanceof Error && err.name === "AuthorizationError") return err.message;
  const e = err as PgLikeError;
  switch (e.code) {
    case "42501": // insufficient_privilege (our RLS/function checks)
      return e.message && !e.message.includes("row-level security")
        ? e.message.replace(/^Not allowed: /, "")
        : "You don't have permission to do that.";
    case "22023": // invalid_parameter_value (our validation messages)
    case "P0002": // no_data_found
      return e.message ?? fallback;
    case "23505":
      return "That already exists. Try a different value.";
    case "23503":
      return "That item no longer exists. Refresh and try again.";
    case "23514":
      return "Some values aren't allowed. Check the form and try again.";
    default:
      return fallback;
  }
}

/** Reads a FormData into a plain object (multi-value keys become arrays). */
export function formToObject(form: FormData): Record<string, FormDataEntryValue | FormDataEntryValue[]> {
  const out: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [key, value] of form.entries()) {
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else out[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
  }
  return out;
}
