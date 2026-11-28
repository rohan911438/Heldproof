import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { ACTIVE_AGENCY_COOKIE, getUser } from "@/server/auth";
import { acceptInvite, previewInvite } from "@/server/invites";
import { signOut } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Accept invite", robots: { index: false } };

const MESSAGES = {
  invalid: { title: "This invite link isn't valid", body: "Check that you copied the whole link, or ask for a new invite." },
  expired: { title: "This invite has expired", body: "Invites last 7 days. Ask the person who invited you to send a new one." },
  used: { title: "This invite was already used", body: "If that was you, just sign in." },
  revoked: { title: "This invite was cancelled", body: "Ask the person who invited you to send a new one." },
} as const;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-ledger-grid flex min-h-dvh flex-col">
      <header className="px-4 py-5 sm:px-8">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-8">
        <div className="w-full max-w-sm rounded-xl border bg-surface p-6 text-center shadow-sm">{children}</div>
      </main>
    </div>
  );
}

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const invite = await previewInvite(token);
  const user = await getUser();

  if (invite.status !== "valid") {
    const m = MESSAGES[invite.status];
    return (
      <Shell>
        <h1 className="text-lg font-semibold">{m.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{m.body}</p>
        <Button asChild variant="secondary" className="mt-6 w-full">
          <Link href={user ? "/after-login" : "/login"}>{user ? "Go to Heldproof" : "Sign in"}</Link>
        </Button>
      </Shell>
    );
  }

  const target = invite.kind === "client" ? `${invite.clientName}'s results portal` : invite.agencyName;
  const next = `/invite/${token}`;

  async function accept() {
    "use server";
    const u = await getUser();
    if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
    const result = await acceptInvite(token, u);
    if (!result.ok) redirect(next);
    if (result.kind === "team") {
      (await cookies()).set(ACTIVE_AGENCY_COOKIE, result.agencyId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    redirect(result.next);
  }

  return (
    <Shell>
      <p className="font-mono text-xs text-muted-foreground">Invitation</p>
      <h1 className="mt-2 text-lg font-semibold">Join {target}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {invite.kind === "client"
          ? `${invite.agencyName} invited you to see every meeting they book for you, with proof, and confirm which were qualified.`
          : `You've been invited to ${invite.agencyName} on Heldproof as ${invite.role}.`}
      </p>
      {!user ? (
        <div className="mt-6 grid gap-2">
          <Button asChild className="w-full">
            <Link href={`/signup?next=${encodeURIComponent(next)}&email=${encodeURIComponent(invite.email)}`}>
              Create account to accept
            </Link>
          </Button>
          <Button asChild variant="secondary" className="w-full">
            <Link href={`/login?next=${encodeURIComponent(next)}`}>I already have an account</Link>
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            Invite for <span className="font-medium text-foreground">{invite.email}</span>
          </p>
        </div>
      ) : user.email.toLowerCase() !== invite.email.toLowerCase() ? (
        <div className="mt-6 grid gap-3 text-sm">
          <p className="rounded-md border border-status-warning/30 bg-status-warning/5 px-3 py-2 text-status-warning">
            This invite is for <strong>{invite.email}</strong>, but you&apos;re signed in as <strong>{user.email}</strong>.
          </p>
          <form action={signOut}>
            <Button type="submit" variant="secondary" className="w-full">
              Sign out and switch account
            </Button>
          </form>
        </div>
      ) : (
        <form action={accept} className="mt-6">
          <Button type="submit" className="w-full">
            Accept invite
          </Button>
        </form>
      )}
    </Shell>
  );
}
