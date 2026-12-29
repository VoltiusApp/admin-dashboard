import Link from "next/link";
import { adminGet } from "@/app/lib/admin-api";
import { formatDateTime, relTime } from "@/app/lib/format";
import {
  Badge,
  Card,
  DATE_TD_CLASS,
  EmptyState,
  FetchProblem,
  LINK_CLASS,
  Notice,
  Page,
  PageHeader,
  ROW_LINK_CLASS,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
  cx,
} from "@/app/components/ui";
import { EndSessionButton } from "./EndSessionButton";

export const dynamic = "force-dynamic";

interface TerminalSession {
  id: string;
  /** Teams whose vaults it is shared with; empty for an invite-link or direct share. */
  teams: { id: string; name: string }[];
  host_user_id: string;
  host_email: string;
  connection_name: string;
  visibility: string;
  created_at: string;
  live: boolean;
  participants: number;
}

const VISIBILITY: Record<string, string> = {
  invite_link: "invite link",
  direct: "direct invite",
  vault: "team vault",
  // Column default from migration 004; only rows from before vault sharing have it.
  public: "team (legacy)",
};

export default async function TerminalsPage() {
  const result = await adminGet<{ sessions: TerminalSession[]; total: number }>("/v1/admin/terminal-sessions");

  return (
    <Page>
      <PageHeader
        eyebrow="terminals"
        title="Shared terminal sessions"
        description="Sessions that have not ended. What is typed and shown in them is end-to-end encrypted and never reaches this page."
      />

      {!("data" in result) ? (
        <FetchProblem result={result} what="Terminal sessions" missing="This server has no admin terminal endpoints yet." />
      ) : (
        <>
        {result.data.total > result.data.sessions.length && (
          <Notice tone="warning">
            Showing the newest {result.data.sessions.length} of {result.data.total} open sessions.
          </Notice>
        )}
        <Card className="overflow-x-auto">
          {result.data.sessions.length === 0 ? (
            <EmptyState>No shared session is running.</EmptyState>
          ) : (
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Connection</th>
                  <th className={TH_CLASS}>Host</th>
                  <th className={TH_CLASS}>Shared with</th>
                  <th className={TH_CLASS}>State</th>
                  <th className={TH_CLASS}>Started</th>
                  <th className={TH_CLASS}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.data.sessions.map((s) => (
                  <tr key={s.id} className={TR_CLASS}>
                    <td className={`${TD_CLASS} font-mono text-xs text-zinc-200`}>{s.connection_name}</td>
                    <td className={TD_CLASS}>
                      <Link href={`/admin/users/${s.host_user_id}`} className={ROW_LINK_CLASS}>
                        {s.host_email}
                      </Link>
                    </td>
                    <td className={TD_CLASS}>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge>{VISIBILITY[s.visibility] ?? s.visibility}</Badge>
                        {s.teams.map((t) => (
                          <Link key={t.id} href={`/admin/teams/${t.id}`} className={cx(LINK_CLASS, "text-xs")}>
                            {t.name}
                          </Link>
                        ))}
                      </span>
                    </td>
                    <td className={TD_CLASS}>
                      {s.live ? (
                        <Badge tone="emerald">
                          live · {s.participants} attached
                        </Badge>
                      ) : (
                        <Badge tone="amber" title="The database still lists it, but the server process that held it is gone">
                          stale
                        </Badge>
                      )}
                    </td>
                    <td className={DATE_TD_CLASS} title={formatDateTime(s.created_at)}>
                      {relTime(s.created_at, { ago: true })}
                    </td>
                    <td className={`${TD_CLASS} text-right`}>
                      <EndSessionButton sessionId={s.id} label={`on ${s.connection_name} hosted by ${s.host_email}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        </>
      )}
    </Page>
  );
}
