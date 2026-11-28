import { Logo } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-ledger-grid flex min-h-dvh flex-col">
      <header className="px-4 py-5 sm:px-8">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
        <div className="w-full max-w-sm">{children}</div>
      </main>
      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
        <a href="/legal/terms" className="hover:text-foreground">
          Terms
        </a>
        <span className="mx-2">·</span>
        <a href="/legal/privacy" className="hover:text-foreground">
          Privacy
        </a>
      </footer>
    </div>
  );
}
