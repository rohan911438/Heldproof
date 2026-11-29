import Link from "next/link";

export function ProsePage({
  eyebrow,
  title,
  summary,
  updated,
  nav,
  children,
}: {
  eyebrow: string;
  title: string;
  summary?: string;
  updated?: string;
  nav?: { href: string; label: string; active?: boolean }[];
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <div className="bg-ledger-grid hp-mask-fade-b absolute inset-x-0 top-0 -z-10 h-72" aria-hidden />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[200px_1fr]">
        {nav ? (
          <nav aria-label="Section" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={n.active ? "page" : undefined}
                    className={`block rounded-md px-3 py-1.5 text-sm whitespace-nowrap ${n.active ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <div className="hidden lg:block" />
        )}
        <article className="max-w-3xl">
          <p className="font-mono text-xs tracking-wider text-accent uppercase">{eyebrow}</p>
          <h1 className="hp-rise mt-3 text-4xl font-semibold tracking-tight text-balance">{title}</h1>
          {summary && <p className="mt-3 text-lg text-pretty text-muted-foreground">{summary}</p>}
          {updated && <p className="mt-2 font-mono text-xs text-muted-foreground">Last updated {updated}</p>}
          <div className="mt-10 grid gap-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_li]:pl-1 [&_p]:leading-relaxed [&_p]:text-pretty [&_p]:text-muted-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:text-muted-foreground">
            {children}
          </div>
        </article>
      </div>
    </div>
  );
}
