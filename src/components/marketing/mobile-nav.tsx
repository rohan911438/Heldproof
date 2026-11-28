"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#story", label: "How it works" },
  { href: "/#product", label: "Product" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/#faq", label: "FAQ" },
  { href: "/login", label: "Sign in" },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex size-9 items-center justify-center rounded-md hover:bg-muted">
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <div className={cn("fixed inset-x-0 top-16 z-40 origin-top border-b bg-background/95 backdrop-blur-xl transition-all duration-300", open ? "scale-y-100 opacity-100" : "pointer-events-none scale-y-95 opacity-0")}>
        <nav className="mx-auto grid max-w-6xl gap-1 px-4 py-4" aria-label="Mobile">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-base hover:bg-muted">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
