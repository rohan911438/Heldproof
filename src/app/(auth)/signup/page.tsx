import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getUser } from "@/server/auth";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") || undefined : undefined;
  if (await getUser()) redirect(next ?? "/after-login");
  const email = typeof sp.email === "string" ? sp.email : undefined;
  return <SignupForm next={next} email={email} />;
}
