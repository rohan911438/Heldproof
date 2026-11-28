import "server-only";
import type { z } from "zod";
import { getServerEnv } from "@/lib/env";

/**
 * The one place that talks to an LLM. Swap the provider here (e.g. Claude Haiku)
 * without touching callers. Gemini REST, JSON output, Zod-validated.
 */
// gemini-2.5-flash is closed to new API keys; override with GEMINI_MODEL when Google retires this one.
export const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** Used when the main model is overloaded or rate-limited, before giving up to the template. */
export const AI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";
const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

export class AIUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIUnavailableError";
  }
}

class RetryableError extends AIUnavailableError {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callOnce(
  model: string,
  system: string,
  prompt: string,
  apiKey: string,
  attempts: number,
): Promise<string> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const last = attempt === attempts - 1;
    let res: Response;
    try {
      res = await fetch(endpoint(model), {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
            maxOutputTokens: 4096,
          },
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      if (last)
        throw new RetryableError(
          e instanceof Error && e.name === "TimeoutError"
            ? `${model} timed out`
            : `${model} request failed`,
        );
      await sleep(1500 * 2 ** attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      if (last) throw new RetryableError(`${model} returned ${res.status}`);
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new RetryableError(`${model} returned ${res.status}`);
    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    // Usage only — never log prompts or outputs (they contain client data).
    console.info("[ai] usage", {
      model,
      in: body.usageMetadata?.promptTokenCount,
      out: body.usageMetadata?.candidatesTokenCount,
    });
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text) throw new AIUnavailableError("AI returned no content");
    return text;
  }
  throw new AIUnavailableError("AI request failed");
}

/** Asks for JSON matching `schema`. Retries once with the validation error, then throws. */
export async function generateStructured<T>({
  system,
  prompt,
  schema,
}: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
}): Promise<{ data: T; model: string }> {
  const apiKey = getServerEnv().GEMINI_API_KEY;
  if (!apiKey) throw new AIUnavailableError("AI is not configured");
  let model = AI_MODEL;
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const p =
      attempt === 0
        ? prompt
        : `${prompt}\n\nYour previous answer was invalid: ${lastError}\nReturn only valid JSON that matches the shape exactly.`;
    let text: string;
    try {
      text = await callOnce(model, system, p, apiKey, model === AI_FALLBACK_MODEL ? 3 : 1);
    } catch (e) {
      // Main model overloaded / rate-limited / timing out: try the lighter model before giving up.
      if (!(e instanceof RetryableError) || model === AI_FALLBACK_MODEL) throw e;
      console.warn("[ai] falling back:", e.message);
      model = AI_FALLBACK_MODEL;
      text = await callOnce(model, system, p, apiKey, 3);
    }
    try {
      const parsed = schema.safeParse(JSON.parse(text));
      if (parsed.success) return { data: parsed.data, model };
      lastError = parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")
        .slice(0, 500);
    } catch {
      lastError = "not valid JSON";
    }
  }
  throw new AIUnavailableError(`AI output invalid: ${lastError}`);
}
