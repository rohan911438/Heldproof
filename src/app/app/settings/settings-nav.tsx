"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building, CreditCard, FlaskConical, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/app/settings", label: "Workspace", icon: Building },
  { href: "/app/settings/team", label: "Team", icon: Users },
  { href: "/app/settings/billing", label: "Plan & billing", icon: CreditCard },
  { href: "/app/settings/profile", label: "Your profile", icon: User },
  { href: "/app/settings/demo", label: "Demo data", icon: FlaskConical },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
      <ul className="flex [scrollbar-width:none] gap-1 overflow-x-auto lg:flex-col">
        {ITEMS.map((it) => {
          const active = pathname === it.href;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
                  active
                    ? "bg-muted font-medium"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <it.icon className="size-4" aria-hidden />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
