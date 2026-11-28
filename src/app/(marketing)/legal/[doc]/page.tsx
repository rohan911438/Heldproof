import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProsePage } from "@/components/marketing/prose-page";
import { LEGAL_DOCS, SUBPROCESSORS, getLegalDoc } from "@/content/legal";

const ALL = [...LEGAL_DOCS.map((d) => ({ slug: d.slug, title: d.title })), { slug: "subprocessors", title: "Sub-processors" }];

export function generateStaticParams() {
  return ALL.map((d) => ({ doc: d.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const { doc } = await params;
  const d = ALL.find((x) => x.slug === doc);
  return { title: d?.title ?? "Legal" };
}

export default async function LegalPage({ params }: PageProps<"/legal/[doc]">) {
  const { doc } = await params;
  const nav = ALL.map((d) => ({ href: `/legal/${d.slug}`, label: d.title, active: d.slug === doc }));

  if (doc === "subprocessors") {
    return (
      <ProsePage eyebrow="Legal" title="Sub-processors" summary="Third parties that process customer data on our behalf." updated="2026-11-28" nav={nav}>
        <div className="overflow-x-auto rounded-xl border bg-surface">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
                <th className="px-4 py-3 font-medium">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {SUBPROCESSORS.map((s) => (
                <tr key={s.name}>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{s.purpose}</td>
                  <td className="px-4 py-3 text-muted-foreground">{s.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>We give at least 14 days&apos; notice by email before adding a new sub-processor.</p>
      </ProsePage>
    );
  }

  const d = getLegalDoc(doc);
  if (!d) notFound();
  return (
    <ProsePage eyebrow="Legal" title={d.title} summary={d.summary} updated={d.updated} nav={nav}>
      {d.sections.map((s) => (
        <section key={s.heading} className="grid gap-3">
          <h2>{s.heading}</h2>
          {s.body.map((b, i) =>
            Array.isArray(b) ? (
              <ul key={i}>
                {b.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            ) : (
              <p key={i}>{b}</p>
            ),
          )}
        </section>
      ))}
    </ProsePage>
  );
}
