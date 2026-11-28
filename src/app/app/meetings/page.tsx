import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2 } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { createClient } from "@/lib/supabase/server";
import { requireAgency } from "@/server/auth";
import { getMeetingDetail, listMeetings, meetingFiltersSchema, viewCounts } from "@/server/queries/meetings";
import { AddMeetingButton } from "./add-meeting";
import { MeetingFiltersBar } from "./filters";
import { MeetingSheet } from "./meeting-sheet";
import { MeetingsTable } from "./table";
import { DemoDataButton } from "../demo-button";

export const metadata: Metadata = { title: "Meetings" };

export default async function MeetingsPage({ searchParams }: PageProps<"/app/meetings">) {
  const ctx = await requireAgency();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filters = meetingFiltersSchema.parse({
    view: one(sp.view),
    client: one(sp.client) || undefined,
    q: one(sp.q) || undefined,
    range: one(sp.range),
    page: one(sp.page),
  });
  const meetingId = one(sp.meeting);

  const supabase = await createClient();
  const [result, counts, clients, detail] = await Promise.all([
    listMeetings(ctx.agency.id, filters),
    viewCounts(ctx.agency.id),
    supabase.from("clients").select("id, name").eq("agency_id", ctx.agency.id).neq("status", "archived").order("name"),
    meetingId && /^[0-9a-f-]{36}$/.test(meetingId) ? getMeetingDetail(ctx.agency.id, meetingId) : Promise.resolve(null),
  ]);
  const clientList = clients.data ?? [];
  const isEmptyAgency = clientList.length === 0;

  return (
    <>
      <PageHeader
        title="Meetings"
        description="Every meeting from booked to invoiced, with proof."
        actions={!isEmptyAgency && <AddMeetingButton clients={clientList} />}
      />
      {isEmptyAgency ? (
        <EmptyState
          icon={CalendarCheck2}
          title="No meetings yet"
          description="Meetings appear here automatically once you connect a sending tool or calendar. You can also add them by hand, or explore with demo data first."
          action={
            <>
              <DemoDataButton />
              <Link href="/app/clients?new=1" className="inline-flex h-9 items-center rounded-md border bg-surface px-4 text-sm font-medium hover:bg-muted">
                Add a client
              </Link>
            </>
          }
        />
      ) : (
        <>
          <MeetingFiltersBar filters={filters} clients={clientList} counts={counts} />
          <MeetingsTable result={result} filters={filters} timeZone={ctx.agency.timezone} />
        </>
      )}
      {detail && <MeetingSheet detail={detail} timeZone={ctx.agency.timezone} />}
    </>
  );
}
