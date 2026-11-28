import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getUser } from "@/server/auth";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  oauth: "Google sign-in didn't complete. Please try again.",
  link: "That sign-in link has expired or was already used. Request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") || undefined : undefined;
  if (await getUser()) redirect(next ?? "/after-login");
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return <LoginForm next={next} initialError={error} />;
}
