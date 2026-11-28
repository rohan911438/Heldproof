"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function PortalNav({ base }: { base: string }) {
  const pathname = usePathname();
  const items = [
    { href: base, label: "Overview" },
    { href: `${base}/meetings`, label: "Meetings" },
    { href: `${base}/reports`, label: "Reports" },
    { href: `${base}/invoices`, label: "Invoices" },
  ];
  return (
    <nav aria-label="Portal" className="mx-auto max-w-5xl px-2">
      <ul className="flex [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden">
        {items.map((it) => {
          const active = it.href === base ? pathname === base : pathname.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                  active
                    ? "text-foreground border-[var(--brand)] font-medium"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
