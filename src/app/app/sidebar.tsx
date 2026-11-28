"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog as D } from "radix-ui";
import {

  Building2,
  CalendarCheck2,
  Check,
  ChevronsUpDown,
  FileText,
  LayoutDashboard,
  Megaphone,
  Menu as MenuIcon,
  Plug,
  Receipt,
  Settings,
  X,
} from "lucide-react";
import { LogoMark } from "@/components/brand";
import { Avatar } from "@/components/ui/primitives";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";
import { switchAgency } from "./shell-actions";

export const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/meetings", label: "Meetings", icon: CalendarCheck2 },
  { href: "/app/clients", label: "Clients", icon: Building2 },
  { href: "/app/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/app/reports", label: "Reports", icon: FileText },
  { href: "/app/billing", label: "Billing", icon: Receipt },
  { href: "/app/integrations", label: "Integrations", icon: Plug },
  { href: "/app/settings", label: "Settings", icon: Settings },
] as const;

type AgencyOption = { id: string; name: string; logo_url: string | null; brand_color: string };

function AgencySwitcher({ current, agencies }: { current: AgencyOption; agencies: AgencyOption[] }) {
  return (
    <Menu>
      <MenuTrigger className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-muted">
        <Avatar name={current.name} src={current.logo_url} color={current.brand_color} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{current.name}</span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" aria-hidden />
      </MenuTrigger>
      <MenuContent align="start" className="w-60">
        <MenuLabel>Workspaces</MenuLabel>
        {agencies.map((a) => (
          <MenuItem key={a.id} onSelect={() => a.id !== current.id && switchAgency(a.id)}>
            <Avatar name={a.name} src={a.logo_url} color={a.brand_color} className="size-5 text-[9px]" />
            <span className="flex-1 truncate">{a.name}</span>
            {a.id === current.id && <Check className="!text-accent" />}
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem asChild>
          <Link href="/app/settings">
            <Settings /> Workspace settings
          </Link>
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function NavLinks({ onNavigate, badges }: { onNavigate?: () => void; badges?: Partial<Record<string, number>> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="grid gap-0.5">
      {NAV.map((item) => {
        const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const badge = badges?.[item.href];
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              active && "bg-muted font-medium text-foreground",
            )}
          >
            <item.icon className="size-4" aria-hidden />
            <span className="flex-1">{item.label}</span>
            {badge ? (
              <span className="rounded-full bg-accent-soft px-1.5 font-mono text-[11px] text-accent tabular-nums">{badge}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({
  current,
  agencies,
  badges,
  footer,
}: {
  current: AgencyOption;
  agencies: AgencyOption[];
  badges?: Partial<Record<string, number>>;
  footer?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const body = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col gap-4 p-3">
      <AgencySwitcher current={current} agencies={agencies} />
      <NavLinks onNavigate={onNavigate} badges={badges} />
      <div className="mt-auto">{footer}</div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r bg-surface/60 lg:block">{body()}</aside>

      {/* Mobile */}
      <div className="flex items-center gap-2 border-b bg-surface px-3 py-2 lg:hidden">
        <D.Root open={open} onOpenChange={setOpen}>
          <D.Trigger className="rounded-md p-1.5 hover:bg-muted" aria-label="Open menu">
            <MenuIcon className="size-5" />
          </D.Trigger>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-black/30" />
            <D.Content className="fixed inset-y-0 left-0 z-50 w-72 border-r bg-surface shadow-xl focus:outline-none">
              <D.Title className="sr-only">Navigation</D.Title>
              <D.Description className="sr-only">Main navigation</D.Description>
              <D.Close className="absolute top-3 right-3 rounded-md p-1 hover:bg-muted" aria-label="Close menu">
                <X className="size-4" />
              </D.Close>
              {body(() => setOpen(false))}
            </D.Content>
          </D.Portal>
        </D.Root>
        <LogoMark className="size-5" />
        <span className="truncate text-sm font-medium">{current.name}</span>
      </div>
    </>
  );
}

