import type { Metadata } from "next";
import {
  Avatar,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
} from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { requireAgency } from "@/server/auth";
import { InviteTeammateForm, MemberRow, RevokeInviteButton } from "../forms";

export const metadata: Metadata = { title: "Team" };

function isExpired(iso: string) {
  return new Date(iso).getTime() < Date.now();
}

export default async function TeamPage() {
  const ctx = await requireAgency();
  const supabase = await createClient();
  const [members, invites] = await Promise.all([
    supabase
      .from("agency_members")
      .select("id, user_id, role, created_at")
      .eq("agency_id", ctx.agency.id)
      .order("created_at"),
    supabase
      .from("invites")
      .select("id, email, agency_role, created_at, expires_at")
      .eq("agency_id", ctx.agency.id)
      .is("client_id", null)
      .is("accepted_at", null)
      .is("revoked_at", null),
  ]);
  const ids = (members.data ?? []).map((m) => m.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const isAdmin = ctx.role !== "member";
  const pending = (invites.data ?? []).filter((i) => !isExpired(i.expires_at));

  return (
    <div className="grid gap-6">
      {isAdmin && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Invite a teammate</CardTitle>
              <CardDescription>
                Admins can manage clients, billing and the team. Members can work meetings and
                clients.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <InviteTeammateForm />
          </CardContent>
        </Card>
      )}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>
            Team{" "}
            <span className="text-muted-foreground ml-1 font-mono text-sm font-normal">
              {members.data?.length ?? 0}
            </span>
          </CardTitle>
        </CardHeader>
        <Table>
          <THead>
            <tr>
              <TH>Person</TH>
              <TH className="hidden sm:table-cell">Joined</TH>
              <TH className="text-right">Role</TH>
            </tr>
          </THead>
          <TBody>
            {(members.data ?? []).map((m) => {
              const p = byId.get(m.user_id);
              const name = p?.full_name || p?.email || "Unknown";
              return (
                <TR key={m.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <Avatar name={name} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {name}
                          {m.user_id === ctx.user.id && (
                            <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                              (you)
                            </span>
                          )}
                        </p>
                        {p?.full_name && (
                          <p className="text-muted-foreground truncate text-xs">{p.email}</p>
                        )}
                      </div>
                    </div>
                  </TD>
                  <TD className="text-muted-foreground hidden sm:table-cell">
                    {formatDate(m.created_at)}
                  </TD>
                  <TD className="text-right">
                    <MemberRow
                      id={m.id}
                      role={m.role}
                      canManage={isAdmin && m.user_id !== ctx.user.id}
                    />
                  </TD>
                </TR>
              );
            })}
            {pending.map((i) => (
              <TR key={i.id}>
                <TD>
                  <p className="font-medium">{i.email}</p>
                  <p className="text-muted-foreground text-xs">
                    Invited {formatDate(i.created_at)} · pending
                  </p>
                </TD>
                <TD className="text-muted-foreground hidden capitalize sm:table-cell">
                  {i.agency_role}
                </TD>
                <TD className="text-right">{isAdmin && <RevokeInviteButton id={i.id} />}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
