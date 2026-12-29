import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { adminGet } from "@/app/lib/admin-api";
import { getMeta } from "@/app/lib/get-meta";
import { formatDate, formatDateTime } from "@/app/lib/format";
import {
  Badge,
  DATE_TD_CLASS,
  EmptyState,
  FetchProblem,
  LINK_CLASS,
  Page,
  PageHeader,
  ROW_LINK_CLASS,
  Section,
  StatCard,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TierBadge,
  TR_CLASS,
} from "@/app/components/ui";
import type { TeamDetail } from "../teams-data";

export const dynamic = "force-dynamic";

const JOIN_REASON: Record<string, string> = {
  approval: "needs approval",
  email_unverified: "email not verified",
  seat_limit: "no free seat",
};

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [fetched, meta] = await Promise.all([
    adminGet<TeamDetail>(`/v1/admin/teams/${encodeURIComponent(id)}`),
    getMeta(),
  ]);
  // A malformed id is a 400 from the server; to the admin it's the same as an unknown team.
  const result = "error" in fetched && fetched.error.startsWith("400") ? { missing: true as const } : fetched;

  return (
    <Page width="max-w-5xl">
      <Link href="/admin/teams" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-white transition-colors -mb-4">
        <ArrowLeft className="size-4" aria-hidden />
        Teams
      </Link>

      {!("data" in result) ? (
        <FetchProblem result={result} what="This team" missing="Team not found, or this server has no team endpoints." />
      ) : (
        <TeamView team={result.data} showPlan={!meta.self_hosted} />
      )}
    </Page>
  );
}

function TeamView({ team, showPlan }: { team: TeamDetail; showPlan: boolean }) {
  return (
    <>
      <PageHeader
        eyebrow="team"
        title={team.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {showPlan && <TierBadge tier={team.seat_plan} />}
            <span>
              billed to{" "}
              <Link href={`/admin/users/${team.billing_owner_id}`} className={LINK_CLASS}>
                {team.billing_owner_email}
              </Link>
              , created {formatDate(team.created_at)}
            </span>
          </span>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Members" value={team.member_count} tone="cyan" />
        <StatCard label="Open invitations" value={team.pending_invitations} sub="not accepted, not expired" />
        <StatCard
          label="Join requests"
          value={team.pending_join_requests}
          sub="waiting for a team admin"
          tone={team.pending_join_requests > 0 ? "amber" : "neutral"}
        />
      </div>

      <Section title="members" flush>
        {team.members.length === 0 ? (
          <EmptyState>No members.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Member</th>
                <th className={TH_CLASS}>Roles</th>
                <th className={TH_CLASS}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {team.members.map((m) => (
                <tr key={m.user_id} className={TR_CLASS}>
                  <td className={TD_CLASS}>
                    <Link href={`/admin/users/${m.user_id}`} className={ROW_LINK_CLASS}>
                      {m.email}
                    </Link>
                    <span className="block font-mono text-xs text-zinc-500">@{m.handle}</span>
                  </td>
                  <td className={TD_CLASS}>
                    <span className="flex flex-wrap gap-1.5">
                      {m.roles.length === 0 ? (
                        <span className="text-zinc-600">none</span>
                      ) : (
                        m.roles.map((r) => (
                          <Badge key={r} tone={r === "owner" ? "amber" : "neutral"}>
                            {r}
                          </Badge>
                        ))
                      )}
                      {m.is_billing_owner && <Badge tone="emerald">billing</Badge>}
                    </span>
                  </td>
                  <td className={DATE_TD_CLASS}>{formatDate(m.joined_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="invitations" flush>
        {team.invitations.length === 0 ? (
          <EmptyState>No unaccepted invitations.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Email</th>
                <th className={TH_CLASS}>Grants</th>
                <th className={TH_CLASS}>Status</th>
                <th className={TH_CLASS}>Sent</th>
                <th className={TH_CLASS}>Expires</th>
              </tr>
            </thead>
            <tbody>
              {team.invitations.map((i) => (
                <tr key={i.id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} text-zinc-200`}>{i.email}</td>
                  <td className={TD_CLASS}>
                    <span className="flex flex-wrap gap-1.5">
                      {i.roles.map((r) => (
                        <Badge key={r}>{r}</Badge>
                      ))}
                    </span>
                  </td>
                  <td className={TD_CLASS}>
                    <Badge tone={i.status === "open" ? "cyan" : "neutral"}>{i.status}</Badge>
                  </td>
                  <td className={DATE_TD_CLASS}>{formatDateTime(i.created_at)}</td>
                  <td className={DATE_TD_CLASS}>{formatDateTime(i.expires_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="join requests" flush>
        {team.join_requests.length === 0 ? (
          <EmptyState>No pending join requests.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>User</th>
                <th className={TH_CLASS}>Why it waits</th>
                <th className={TH_CLASS}>Asked</th>
              </tr>
            </thead>
            <tbody>
              {team.join_requests.map((r) => (
                <tr key={r.id} className={TR_CLASS}>
                  <td className={TD_CLASS}>
                    <Link href={`/admin/users/${r.user_id}`} className={ROW_LINK_CLASS}>
                      {r.email}
                    </Link>
                  </td>
                  <td className={`${TD_CLASS} text-zinc-400`}>{r.reason ? (JOIN_REASON[r.reason] ?? r.reason) : "—"}</td>
                  <td className={DATE_TD_CLASS}>{formatDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <p className="text-xs text-zinc-600">
        Read only. Membership, roles and vault keys stay with the team&apos;s own admins, because the
        team&apos;s data is end-to-end encrypted.
      </p>
    </>
  );
}
