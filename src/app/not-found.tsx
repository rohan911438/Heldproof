import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="bg-ledger-grid flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="mt-3 max-w-sm text-pretty text-muted-foreground">The link may be old, or the page may have moved. Nothing you did broke anything.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="inline-flex h-10 items-center rounded-md bg-foreground px-5 text-sm font-medium text-background hover:opacity-90">
          Go home
        </Link>
        <Link href="/app" className="inline-flex h-10 items-center rounded-md border px-5 text-sm font-medium hover:bg-surface">
          Open the app
        </Link>
      </div>
    </main>
  );
}
