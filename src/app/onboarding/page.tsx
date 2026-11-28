import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { getMemberships, requireUser } from "@/server/auth";
import { signOut } from "../(auth)/actions";
import { AgencyForm } from "./agency-form";

export const metadata: Metadata = { title: "Set up your workspace" };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const { agencies } = await getMemberships();
  if (agencies.length > 0) redirect("/app");

  return (
    <div className="bg-ledger-grid min-h-dvh">
      <header className="flex items-center justify-between px-4 py-5 sm:px-8">
        <Logo href="/onboarding" />
        <form action={signOut}>
          <button className="text-[13px] text-muted-foreground hover:text-foreground">Sign out ({user.email})</button>
        </form>
      </header>
      <main className="mx-auto max-w-lg px-4 pt-4 pb-16">
        <div className="rounded-xl border bg-surface p-6 shadow-sm sm:p-8">
          <p className="font-mono text-xs text-muted-foreground">Step 1 of 1</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Set up your agency workspace</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            You&apos;ll be able to explore with demo data right after this. Takes 30 seconds.
          </p>
          <AgencyForm />
        </div>
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Invited by an agency? Open the invite link from your email instead.
        </p>
      </main>
    </div>
  );
}
