"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatNumber } from "@/lib/utils";

export function ActivityChart({ data }: { data: { date: string; booked: number; held: number; verified: number }[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Meetings booked, held and verified per day">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="fillHeld" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--status-held)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--status-held)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="fillVerified" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--status-verified)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--status-verified)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            minTickGap={28}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickFormatter={(d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            labelFormatter={(d) => new Date(String(d) + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}
          />
          <Area type="monotone" dataKey="booked" name="Booked" stroke="var(--status-booked)" strokeDasharray="4 3" fill="none" strokeWidth={1.5} />
          <Area type="monotone" dataKey="held" name="Held" stroke="var(--status-held)" fill="url(#fillHeld)" strokeWidth={1.5} />
          <Area type="monotone" dataKey="verified" name="Verified" stroke="var(--status-verified)" fill="url(#fillVerified)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FunnelBars({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="grid gap-2.5">
      {steps.map((s, i) => {
        const prev = steps[i - 1];
        const conv = prev && prev.value > 0 ? (s.value / prev.value) * 100 : null;
        return (
          <li key={s.label} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-sm">
            <span className="text-muted-foreground">{s.label}</span>
            <span className="h-6 overflow-hidden rounded bg-muted">
              <span
                className="block h-full rounded bg-accent/80"
                style={{ width: `${Math.max(2, Math.sqrt(s.value / max) * 100)}%`, opacity: 0.35 + (i / steps.length) * 0.65 }}
              />
            </span>
            <span className="w-28 text-right font-mono text-xs tabular-nums">
              {formatNumber(s.value)}
              {conv !== null && <span className="ml-1.5 text-muted-foreground">{conv < 10 ? conv.toFixed(1) : conv.toFixed(0)}%</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
