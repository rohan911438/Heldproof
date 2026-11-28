"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A statement whose words light up as it scrolls through the viewport.
 * One passive scroll listener, rAF-throttled, writing a CSS variable per word.
 */
export function ScrollWords({ text, className, accent = [] }: { text: string; className?: string; accent?: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>("[data-w]"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      words.forEach((w) => w.style.setProperty("--p", "1"));
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the block's top reaches 85% of the viewport, 1 when its bottom reaches 45%.
      const progress = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
      const lit = progress * words.length;
      words.forEach((w, i) => w.style.setProperty("--p", String(Math.min(1, Math.max(0, lit - i)))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  const accentSet = new Set(accent.map((a) => a.toLowerCase()));
  return (
    <p ref={ref} className={className}>
      {text.split(" ").map((w, i) => (
        <span key={i} data-w className={cn("hp-word", accentSet.has(w.replace(/[^\w]/g, "").toLowerCase()) && "font-display text-accent italic")}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

/** Sticky step list on the left; each artifact on the right activates its step when it reaches mid-screen. */
export function LifecycleStory({ steps }: { steps: { n: string; title: string; body: string; artifact: React.ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
      <ol className="top-28 hidden h-fit gap-1 lg:sticky lg:grid">
        {steps.map((s, i) => (
          <li key={s.n} className="hp-step relative py-5 pl-8" data-active={i === active}>
            <span className="absolute top-0 left-0 h-full w-px bg-border" aria-hidden />
            <span className="hp-step-bar absolute top-0 left-0 h-full w-px bg-accent" aria-hidden />
            <p className="font-mono text-xs text-muted-foreground">{s.n}</p>
            <h3 className="font-display mt-1 text-4xl">{s.title}</h3>
            <p className="mt-2 max-w-sm text-sm text-pretty text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="grid gap-10 lg:gap-[30vh] lg:py-[12vh]">
        {steps.map((s, i) => (
          <div
            key={s.n}
            ref={(el) => {
              refs.current[i] = el;
            }}
            data-i={i}
          >
            {/* Mobile: the step copy sits above its artifact. */}
            <div className="mb-5 lg:hidden">
              <p className="font-mono text-xs text-muted-foreground">{s.n}</p>
              <h3 className="font-display mt-1 text-3xl">{s.title}</h3>
              <p className="mt-2 text-sm text-pretty text-muted-foreground">{s.body}</p>
            </div>
            {s.artifact}
          </div>
        ))}
      </div>
    </div>
  );
}
