import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/brand";
import { parseList, unsubscribe, UNSUBSCRIBE_LISTS } from "@/server/unsubscribe";

export const metadata: Metadata = { title: "Email preferences", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Confirm-then-unsubscribe, so link scanners that prefetch GET requests never unsubscribe anyone. */
export default async function UnsubscribePage({ params, searchParams }: PageProps<"/unsubscribe/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const list = parseList(sp.list);
  const done = sp.done === "1";
  const failed = sp.done === "0";

  async function confirm() {
    "use server";
    const ok = await unsubscribe(token, list);
    redirect(`/unsubscribe/${token}?list=${list}&done=${ok ? "1" : "0"}`);
  }

  return (
    <main className="flex min-h-dvh flex-col items-center bg-background px-4 py-16">
      <Logo />
      <div className="mt-10 w-full max-w-sm rounded-2xl border bg-surface p-6 text-center">
        {done ? (
          <>
            <CheckCircle2 className="mx-auto size-8 text-status-verified" aria-hidden />
            <h1 className="mt-3 text-lg font-semibold">You&apos;re unsubscribed</h1>
            <p className="mt-2 text-sm text-muted-foreground">You won&apos;t receive {UNSUBSCRIBE_LISTS[list]} any more. Important account and verification emails still arrive.</p>
          </>
        ) : failed ? (
          <>
            <h1 className="text-lg font-semibold">This link has expired</h1>
            <p className="mt-2 text-sm text-muted-foreground">Sign in to manage your email preferences instead.</p>
          </>
        ) : (
          <form action={confirm}>
            <h1 className="text-lg font-semibold">Unsubscribe from {UNSUBSCRIBE_LISTS[list]}?</h1>
            <p className="mt-2 text-sm text-muted-foreground">Account, security and meeting-verification emails are not affected.</p>
            <button type="submit" className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-md bg-foreground text-sm font-medium text-background hover:opacity-90">
              Unsubscribe
            </button>
          </form>
        )}
        <Link href="/app/settings/profile" className="mt-5 inline-block text-sm text-muted-foreground hover:text-foreground">
          Manage all email preferences
        </Link>
      </div>
    </main>
  );
}
