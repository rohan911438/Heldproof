"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { PLANS, PLAN_ORDER } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

export function PlansGrid() {
  const [annual, setAnnual] = useState(true);
  return (
    <>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="relative inline-grid grid-cols-2 rounded-full border bg-surface p-1 text-sm">
          <span
            aria-hidden
            className={cn("absolute inset-y-1 w-[calc(50%-4px)] rounded-full bg-foreground transition-transform duration-300 ease-out", annual ? "translate-x-[calc(100%+4px)] left-1" : "left-1")}
          />
          {[
            { v: false, l: "Monthly" },
            { v: true, l: "Annual · 2 months free" },
          ].map((o) => (
            <button
              key={o.l}
              role="radio"
              aria-checked={annual === o.v}
              onClick={() => setAnnual(o.v)}
              className={cn("relative z-10 rounded-full px-4 py-1.5 transition-colors", annual === o.v ? "text-background" : "text-muted-foreground")}
            >
              {o.l}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          const featured = id === "growth";
          const price = annual ? p.priceAnnualMonthly : p.priceMonthly;
          return (
            <div key={id} className={cn("relative flex flex-col rounded-2xl border bg-surface p-6", featured && "border-accent shadow-xl shadow-accent/10 lg:-translate-y-2")}>
              {featured && <span className="absolute -top-3 left-6 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">Most popular</span>}
              <p className="font-medium">{p.name}</p>
              <p className="mt-1 min-h-10 text-sm text-muted-foreground">{p.tagline}</p>
              <p className="mt-4 flex items-baseline gap-1">
                <span key={price} className="hp-row-in font-mono text-4xl font-semibold tracking-tight">
                  ${price}
                </span>
                <span className="text-sm text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 h-4 text-xs text-muted-foreground">{p.priceMonthly > 0 && annual ? `$${price * 12} billed yearly` : p.priceMonthly > 0 ? "Billed monthly" : "Free forever"}</p>
              <Link
                href={`/signup${id === "free" ? "" : `?plan=${id}`}`}
                className={cn(
                  "mt-6 inline-flex h-10 items-center justify-center rounded-lg text-sm font-medium transition-all hover:-translate-y-px",
                  featured ? "bg-accent text-accent-foreground" : id === "free" ? "border bg-surface hover:bg-muted" : "bg-foreground text-background",
                )}
              >
                {id === "free" ? "Start free" : "Start 14-day trial"}
              </Link>
              <ul className="mt-6 grid gap-2.5 text-sm">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> {h}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
