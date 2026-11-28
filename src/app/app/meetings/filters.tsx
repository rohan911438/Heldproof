"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Input, NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { MeetingFilters, MeetingView } from "@/server/queries/meetings";

const VIEWS: { id: MeetingView; label: string; countKey?: "needs_action" | "awaiting_client" | "disputed" | "payable" }[] = [
  { id: "all", label: "All" },
  { id: "needs_action", label: "Needs action", countKey: "needs_action" },
  { id: "awaiting_client", label: "Awaiting client", countKey: "awaiting_client" },
  { id: "needs_evidence", label: "Missing proof" },
  { id: "disputed", label: "Disputed", countKey: "disputed" },
  { id: "payable", label: "Payable", countKey: "payable" },
  { id: "upcoming", label: "Upcoming" },
];

export function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const update = (changes: Record<string, string | null>, opts: { resetPage?: boolean } = { resetPage: true }) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (opts.resetPage) next.delete("page");
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  return { update, pending, params };
}

export function MeetingFiltersBar({
  filters,
  clients,
  counts,
}: {
  filters: MeetingFilters;
  clients: { id: string; name: string }[];
  counts: Record<"needs_action" | "awaiting_client" | "disputed" | "payable", number>;
}) {
  const { update, pending } = useUpdateParams();
  const [q, setQ] = useState(filters.q ?? "");

  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.q ?? "") !== q) update({ q: q || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className={cn("mb-4 grid gap-3 transition-opacity", pending && "opacity-70")}>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Saved views">
        {VIEWS.map((v) => {
          const active = filters.view === v.id;
          const count = v.countKey ? counts[v.countKey] : undefined;
          return (
            <button
              key={v.id}
              role="tab"
              aria-selected={active}
              onClick={() => update({ view: v.id === "all" ? null : v.id })}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] transition-colors",
                active ? "border-foreground/20 bg-surface font-medium shadow-xs" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {v.label}
              {count ? (
                <span className={cn("rounded-full px-1.5 font-mono text-[11px] tabular-nums", v.id === "disputed" ? "bg-status-danger/10 text-status-danger" : "bg-muted text-muted-foreground")}>
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by person, company or client" className="pl-8" aria-label="Search meetings" />
        </div>
        <NativeSelect aria-label="Client" value={filters.client ?? ""} onChange={(e) => update({ client: e.target.value || null })} className="sm:w-52">
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Date range" value={filters.range} onChange={(e) => update({ range: e.target.value === "90" ? null : e.target.value })} className="sm:w-40">
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 12 months</option>
          <option value="all">All time</option>
        </NativeSelect>
      </div>
    </div>
  );
}
