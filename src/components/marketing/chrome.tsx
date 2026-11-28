import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { SUPPORT_EMAIL } from "@/lib/site";
import { MobileNav } from "./mobile-nav";

export const NAV = [
  { href: "/#story", label: "How it works" },
  { href: "/#product", label: "Product" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/#faq", label: "FAQ" },
];

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline-flex">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="group inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-sm font-medium text-background transition-transform hover:-translate-y-px"
          >
            Start free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

const FOOTER = [
  {
    title: "Product",
    links: [
      { href: "/#story", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/security", label: "Security" },
      { href: "/changelog", label: "Changelog" },
    ],
  },
  {
    title: "Works with",
    links: [
      { href: "/#integrations", label: "Smartlead" },
      { href: "/#integrations", label: "Instantly" },
      { href: "/#integrations", label: "HeyReach" },
      { href: "/#integrations", label: "EmailBison" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/legal/privacy", label: "Privacy" },
      { href: "/legal/terms", label: "Terms" },
      { href: "/legal/dpa", label: "DPA" },
      { href: "/legal/subprocessors", label: "Sub-processors" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-pretty text-muted-foreground">The proof layer for outbound agencies. Every meeting verified, every invoice backed by evidence.</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-4 inline-block text-sm text-muted-foreground hover:text-foreground">
            {SUPPORT_EMAIL}
          </a>
        </div>
        {FOOTER.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-medium">{col.title}</p>
            <ul className="mt-3 grid gap-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pointer-events-none overflow-hidden select-none" aria-hidden>
        <p className="hp-wordmark font-display -mb-[0.12em] text-center whitespace-nowrap">Heldproof</p>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Heldproof. Smartlead, Instantly, HeyReach and EmailBison are trademarks of their owners.</p>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
