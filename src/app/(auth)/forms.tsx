"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/action";
import {
  sendMagicLink,
  sendPasswordReset,
  signInWithGoogle,
  signInWithPassword,
  signUp,
  updatePassword,
} from "./actions";

function FormError({ state }: { state: ActionResult<unknown> | null }) {
  if (!state || state.ok) return null;
  return (
    <p role="alert" className="rounded-md border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-sm text-status-danger">
      {state.error}
    </p>
  );
}

function fieldError(state: ActionResult<unknown> | null, name: string) {
  return state && !state.ok ? state.fieldErrors?.[name] : undefined;
}

function CheckInbox({ email, onBack, what }: { email: string; onBack: () => void; what: string }) {
  const [seconds, setSeconds] = useState(60);
  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);
  return (
    <div className="rounded-xl border bg-surface p-6 text-center shadow-sm">
      <span className="mx-auto mb-4 inline-flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
        <MailCheck className="size-5" aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">Check your inbox</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We sent {what} to <span className="font-medium text-foreground">{email}</span>. It can take a minute to
        arrive; check spam if you don&apos;t see it.
      </p>
      <Button variant="secondary" className="mt-6 w-full" disabled={seconds > 0} onClick={onBack}>
        {seconds > 0 ? `Use a different email or resend in ${seconds}s` : "Use a different email or resend"}
      </Button>
    </div>
  );
}

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

function GoogleButton({ next }: { next?: string }) {
  if (!googleEnabled) return null;
  return (
    <>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next ?? ""} />
        <Button type="submit" variant="secondary" className="w-full">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          Continue with Google
        </Button>
      </form>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
}

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, null);
  const [mlState, mlAction, mlPending] = useActionState(sendMagicLink, null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const sentTo = mlState?.ok && dismissed !== mlState ? mlState.data.email : null;

  if (sentTo) return <CheckInbox email={sentTo} what="a sign-in link" onBack={() => setDismissed(mlState)} />;

  return (
    <div className="rounded-xl border bg-surface p-6 shadow-sm">
      <h1 className="text-lg font-semibold">Sign in to Heldproof</h1>
      <p className="mt-1 text-sm text-muted-foreground">Welcome back.</p>
      <div className="mt-6 grid gap-4">
        {initialError && <p role="alert" className="rounded-md border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-sm text-status-danger">{initialError}</p>}
        <GoogleButton next={next} />
        {mode === "password" ? (
          <form action={pwAction} className="grid gap-4" noValidate>
            <input type="hidden" name="next" value={next ?? ""} />
            <FormError state={pwState} />
            <Field label="Work email" htmlFor="email" error={fieldError(pwState, "email")}>
              <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
            </Field>
            <Field label="Password" htmlFor="password" error={fieldError(pwState, "password")}>
              <Input id="password" name="password" type="password" autoComplete="current-password" required />
            </Field>
            <div className="-mt-2 text-right">
              <Link href="/forgot-password" className="text-[13px] text-muted-foreground hover:text-foreground">
                Forgot password?
              </Link>
            </div>
            <Button type="submit" loading={pwPending} className="w-full">
              Sign in
            </Button>
          </form>
        ) : (
          <form action={mlAction} className="grid gap-4" noValidate>
            <input type="hidden" name="next" value={next ?? ""} />
            <FormError state={mlState} />
            <Field label="Work email" htmlFor="ml-email" error={fieldError(mlState, "email")}>
              <Input id="ml-email" name="email" type="email" autoComplete="email" required autoFocus />
            </Field>
            <Button type="submit" loading={mlPending} className="w-full">
              Email me a sign-in link
            </Button>
          </form>
        )}
        <button
          type="button"
          onClick={() => setMode(mode === "password" ? "magic" : "password")}
          className="text-[13px] text-muted-foreground hover:text-foreground"
        >
          {mode === "password" ? "Sign in with an email link instead" : "Sign in with a password instead"}
        </button>
      </div>
      <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
        New to Heldproof?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-medium text-foreground hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ next, email }: { next?: string; email?: string }) {
  const [state, action, pending] = useActionState(signUp, null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const sentTo = state?.ok && dismissed !== state ? state.data.email : null;

  if (sentTo) return <CheckInbox email={sentTo} what="a confirmation link" onBack={() => setDismissed(state)} />;

  return (
    <div className="rounded-xl border bg-surface p-6 shadow-sm">
      <h1 className="text-lg font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-muted-foreground">14-day free trial of Growth. No card required.</p>
      <div className="mt-6 grid gap-4">
        <GoogleButton next={next} />
        <form action={action} className="grid gap-4" noValidate>
          <input type="hidden" name="next" value={next ?? ""} />
          <FormError state={state} />
          <Field label="Your name" htmlFor="fullName" error={fieldError(state, "fullName")}>
            <Input id="fullName" name="fullName" autoComplete="name" required autoFocus />
          </Field>
          <Field label="Work email" htmlFor="email" error={fieldError(state, "email")}>
            <Input id="email" name="email" type="email" autoComplete="email" defaultValue={email} required />
          </Field>
          <Field label="Password" htmlFor="password" hint="At least 8 characters." error={fieldError(state, "password")}>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <Button type="submit" loading={pending} className="w-full">
            Create account
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to our{" "}
            <Link href="/legal/terms" className="underline">Terms</Link> and <Link href="/legal/privacy" className="underline">Privacy Policy</Link>.
          </p>
        </form>
      </div>
      <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-foreground hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(sendPasswordReset, null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const sentTo = state?.ok && dismissed !== state ? state.data.email : null;
  if (sentTo) return <CheckInbox email={sentTo} what="a password reset link" onBack={() => setDismissed(state)} />;
  return (
    <div className="rounded-xl border bg-surface p-6 shadow-sm">
      <h1 className="text-lg font-semibold">Reset your password</h1>
      <p className="mt-1 text-sm text-muted-foreground">We&apos;ll email you a link to choose a new one.</p>
      <form action={action} className="mt-6 grid gap-4" noValidate>
        <FormError state={state} />
        <Field label="Work email" htmlFor="email" error={fieldError(state, "email")}>
          <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <Button type="submit" loading={pending} className="w-full">
          Send reset link
        </Button>
        <Link href="/login" className="text-center text-[13px] text-muted-foreground hover:text-foreground">
          Back to sign in
        </Link>
      </form>
    </div>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <div className="rounded-xl border bg-surface p-6 shadow-sm">
      <h1 className="text-lg font-semibold">Choose a new password</h1>
      <form action={action} className="mt-6 grid gap-4" noValidate>
        <FormError state={state} />
        <Field label="New password" htmlFor="password" hint="At least 8 characters." error={fieldError(state, "password")}>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus />
        </Field>
        <Button type="submit" loading={pending} className="w-full">
          Save password
        </Button>
      </form>
    </div>
  );
}
