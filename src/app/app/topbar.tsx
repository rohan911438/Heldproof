"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Dialog as D } from "radix-ui";
import { Bell, Building2, CalendarCheck2, LifeBuoy, LogOut, Megaphone, MessageSquare, Search, User } from "lucide-react";
import { SUPPORT_EMAIL } from "@/lib/site";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, Kbd } from "@/components/ui/primitives";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlays";
import { cn, formatRelative } from "@/lib/utils";
import { signOut } from "../(auth)/actions";
import { markAllNotificationsRead } from "./shell-actions";
import { searchEverything, type SearchResult } from "./search-action";

export type NotificationItem = { id: string; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string };

export function NotificationsBell({ items }: { items: NotificationItem[] }) {
  const unread = items.filter((i) => !i.read_at).length;
  return (
    <Popover>
      <PopoverTrigger className="relative rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        <Bell className="size-4" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-accent ring-2 ring-background" />}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <form action={markAllNotificationsRead}>
              <button className="text-xs text-muted-foreground hover:text-foreground">Mark all read</button>
            </form>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
          ) : (
            items.map((n) => {
              const content = (
                <>
                  <div className="flex items-start gap-2">
                    {!n.read_at && <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />}
                    <div className={cn("min-w-0", n.read_at && "pl-3.5")}>
                      <p className="text-sm">{n.title}</p>
                      {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>}
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">{formatRelative(n.created_at)}</p>
                    </div>
                  </div>
                </>
              );
              return n.href ? (
                <Link key={n.id} href={n.href} className="block border-b px-3 py-2.5 last:border-0 hover:bg-muted">
                  {content}
                </Link>
              ) : (
                <div key={n.id} className="border-b px-3 py-2.5 last:border-0">
                  {content}
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function UserMenu({ name, email }: { name: string; email: string }) {
  return (
    <Menu>
      <MenuTrigger className="rounded-md p-1 hover:bg-muted" aria-label="Account menu">
        <Avatar name={name || email} className="size-7" />
      </MenuTrigger>
      <MenuContent className="w-64">
        <MenuLabel className="text-foreground">
          <div className="truncate text-sm font-medium">{name || "Your account"}</div>
          <div className="truncate text-xs font-normal text-muted-foreground">{email}</div>
        </MenuLabel>
        <MenuSeparator />
        <MenuItem asChild>
          <Link href="/app/settings/profile">
            <User /> Profile
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Help with Heldproof")}`}>
            <LifeBuoy /> Help &amp; support
          </a>
        </MenuItem>
        <MenuItem asChild>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Heldproof feedback")}`}>
            <MessageSquare /> Send feedback
          </a>
        </MenuItem>
        <div className="flex items-center justify-between px-2 py-1.5 text-sm">
          <span>Theme</span>
          <ThemeToggle />
        </div>
        <MenuSeparator />
        <MenuItem onSelect={() => signOut()}>
          <LogOut /> Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

const ICONS = { client: Building2, meeting: CalendarCheck2, campaign: Megaphone } as const;

export function CommandSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [rawResults, setResults] = useState<SearchResult[]>([]);
  const results = query.trim().length < 2 ? [] : rawResults;
  const [active, setActive] = useState(0);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (query.trim().length < 2) return;
    timer.current = setTimeout(() => {
      startTransition(async () => {
        setResults(await searchEverything(query));
        setActive(0);
      });
    }, 180);
  }, [query]);

  function go(r: SearchResult) {
    setOpen(false);
    setQuery("");
    router.push(r.href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 w-full max-w-xs items-center gap-2 rounded-md border bg-surface px-2.5 text-sm text-muted-foreground hover:bg-muted"
      >
        <Search className="size-3.5" aria-hidden />
        <span className="flex-1 text-left">Search…</span>
        <Kbd>Ctrl K</Kbd>
      </button>
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/30" />
          <D.Content className="fixed top-[12vh] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-xl border bg-surface shadow-2xl focus:outline-none">
            <D.Title className="sr-only">Search</D.Title>
            <D.Description className="sr-only">Search clients, meetings and campaigns</D.Description>
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="size-4 text-muted-foreground" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, results.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === "Enter" && results[active]) {
                    go(results[active]);
                  }
                }}
                placeholder="Search clients, leads, companies, campaigns…"
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                aria-label="Search"
              />
            </div>
            <ul role="listbox" className="max-h-80 overflow-y-auto p-1">
              {query.trim().length < 2 ? (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">Type at least 2 characters.</li>
              ) : results.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">{pending ? "Searching…" : "No results."}</li>
              ) : (
                results.map((r, i) => {
                  const Icon = ICONS[r.type];
                  return (
                    <li key={`${r.type}-${r.id}`} role="option" aria-selected={i === active}>
                      <button
                        type="button"
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(r)}
                        className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm", i === active && "bg-muted")}
                      >
                        <Icon className="size-4 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{r.title}</span>
                          {r.subtitle && <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span>}
                        </span>
                        <span className="text-xs text-muted-foreground capitalize">{r.type}</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
