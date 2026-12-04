import Link from "next/link";
import { Search } from "lucide-react";
import { adminGet } from "@/app/lib/admin-api";
import { getMeta } from "@/app/lib/get-meta";
import { relAge } from "@/app/lib/format";
import {
  Badge,
  buttonClass,
  Card,
  DATE_TD_CLASS,
  cx,
  EmptyState,
  INPUT_CLASS,
  LINK_CLASS,
  FetchProblem,
  Page,
  PageHeader,
  ROW_LINK_CLASS,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TierBadge,
  TR_CLASS,
} from "@/app/components/ui";
import type { TeamsResponse } from "./teams-data";

export const dynamic = "force-dynamic";

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string | string[]; page?: string | string[] }>;
}) {
  const sp = await searchParams;
  // A repeated query parameter arrives as an array; only a plain string counts.
  const search = typeof sp.search === "string" ? sp.search.trim() : "";
  const page = Math.min(100_000, Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const qs = new URLSearchParams({ page: String(page), limit: "50" });
  if (search) qs.set("search", search);
  const [result, meta] = await Promise.all([adminGet<TeamsResponse>(`/v1/admin/teams?${qs}`), getMeta()]);
  const showPlan = !meta.self_hosted;

  const pageHref = (p: number) => `/admin/teams?${new URLSearchParams({ ...(search ? { search } : {}), page: String(p) })}`;

  return (
    <Page>
      <PageHeader
        eyebrow="teams"
        title="Teams"
        description={"data" in result ? `${result.data.total.toLocaleString()} teams, newest first` : undefined}
      />

      <form method="GET" className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="size-4 text-zinc-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
          <input
            name="search"
            defaultValue={search}
            placeholder="Team name or an owner’s email"
            aria-label="Search teams"
            className={cx(INPUT_CLASS, "pl-9")}
          />
        </div>
        <button type="submit" className={buttonClass("primary")}>
          Search
        </button>
      </form>

      {!("data" in result) ? (
        <FetchProblem result={result} what="Teams" missing="This server has no admin team endpoints yet." />
      ) : (
        <>
          <Card className="overflow-x-auto">
            {result.data.teams.length === 0 ? (
              <EmptyState>
                {result.data.total > 0 ? (
                  <>
                    No teams on this page.{" "}
                    <Link href={pageHref(1)} className={LINK_CLASS}>
                      Back to the first page
                    </Link>
                  </>
                ) : search ? (
                  "No team matches this search."
                ) : (
                  "No teams yet."
                )}
              </EmptyState>
            ) : (
              <table className={TABLE_CLASS}>
                <thead>
                  <tr>
                    <th className={TH_CLASS}>Team</th>
                    <th className={TH_CLASS}>Billing owner</th>
                    {showPlan && <th className={TH_CLASS}>Plan</th>}
                    <th className={cx(TH_CLASS, "text-right")}>Members</th>
                    <th className={TH_CLASS}>Pending</th>
                    <th className={TH_CLASS}>Age</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.teams.map((t) => (
                    <tr key={t.id} className={TR_CLASS}>
                      <td className={TD_CLASS}>
                        <Link href={`/admin/teams/${t.id}`} className={`${LINK_CLASS} font-medium`}>
                          {t.name}
                        </Link>
                      </td>
                      <td className={TD_CLASS}>
                        <Link href={`/admin/users/${t.billing_owner_id}`} className={ROW_LINK_CLASS}>
                          {t.billing_owner_email}
                        </Link>
                      </td>
                      {showPlan && (
                        <td className={TD_CLASS}>
                          <TierBadge tier={t.seat_plan} />
                        </td>
                      )}
                      <td className={`${TD_CLASS} text-right tabular-nums text-zinc-200`}>{t.member_count}</td>
                      <td className={TD_CLASS}>
                        <span className="flex gap-1.5">
                          {t.pending_invitations > 0 && <Badge tone="cyan">{t.pending_invitations} invited</Badge>}
                          {t.pending_join_requests > 0 && <Badge tone="amber">{t.pending_join_requests} asking</Badge>}
                          {t.pending_invitations === 0 && t.pending_join_requests === 0 && (
                            <span className="text-zinc-700">—</span>
                          )}
                        </span>
                      </td>
                      <td className={DATE_TD_CLASS}>{relAge(t.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {(result.data.total > result.data.limit || page > 1) && (
            <nav aria-label="Pagination" className="flex items-center justify-between text-sm text-zinc-500">
              <span className="tabular-nums">
                Page {page} of {Math.ceil(result.data.total / result.data.limit)}
              </span>
              <span className="flex gap-2">
                {page > 1 && (
                  <Link href={pageHref(page - 1)} className={buttonClass("secondary", "sm")}>
                    <span aria-hidden>←</span> Newer
                  </Link>
                )}
                {page * result.data.limit < result.data.total && (
                  <Link href={pageHref(page + 1)} className={buttonClass("secondary", "sm")}>
                    Older <span aria-hidden>→</span>
                  </Link>
                )}
              </span>
            </nav>
          )}
        </>
      )}
    </Page>
  );
}
