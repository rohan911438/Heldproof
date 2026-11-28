import type { Metadata } from "next";
import { ProsePage } from "@/components/marketing/prose-page";

export const metadata: Metadata = { title: "Changelog", description: "What's new in Heldproof." };

const ENTRIES = [
  {
    date: "2026-11-28",
    title: "Clients, verified ledger and the new website",
    items: [
      "Clients: campaign mapping, versioned billing rules and portal invites.",
      "Meeting ledger with saved views, evidence uploads, disputes and a full audit timeline.",
      "Agency dashboard with funnel, client health and a setup checklist.",
      "One-click demo data so you can explore before connecting anything.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <ProsePage eyebrow="Changelog" title="What's new" summary="We ship every week. Here's the log.">
      <ol className="relative grid gap-12 border-l pl-8">
        {ENTRIES.map((e) => (
          <li key={e.date} className="relative">
            <span className="absolute top-1.5 -left-[37px] size-3 rounded-full border-2 border-background bg-accent" aria-hidden />
            <p className="font-mono text-xs text-muted-foreground">{e.date}</p>
            <h2 className="mt-1">{e.title}</h2>
            <ul className="mt-3">
              {e.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </ProsePage>
  );
}
