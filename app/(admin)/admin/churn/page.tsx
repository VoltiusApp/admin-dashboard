import { adminFetch } from "@/app/lib/admin-api";
import Link from "next/link";
import { formatDateTime } from "@/app/lib/format";
import {
  buttonClass,
  Card,
  cx,
  EmptyState,
  Field,
  INPUT_CLASS,
  LINK_CLASS,
  Page,
  PageHeader,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TierChange,
  TR_CLASS,
} from "@/app/components/ui";

interface ChurnEvent {
  id: string;
  user_id: string;
  from_tier: string;
  to_tier: string;
  reason: string | null;
  created_at: string;
}

export default async function ChurnPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const from =
    sp.from ??
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const to = sp.to ?? new Date().toISOString().slice(0, 10);

  const qs = new URLSearchParams({ from, to });
  let events: ChurnEvent[] = [];
  try {
    const res = await adminFetch(`/v1/admin/churn?${qs}`);
    if (res.ok) events = await res.json();
  } catch {
    // silent
  }

  return (
    <Page>
      <PageHeader
        eyebrow="churn"
        title="Tier changes"
        description={`${events.length} events between ${from} and ${to}`}
      />

      <form method="GET" className="flex flex-wrap gap-3 items-end">
        <Field label="From" htmlFor="from">
          <input id="from" name="from" type="date" defaultValue={from} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <Field label="To" htmlFor="to">
          <input id="to" name="to" type="date" defaultValue={to} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <button type="submit" className={buttonClass("primary")}>
          Apply
        </button>
      </form>

      <Card className="overflow-x-auto">
        {events.length === 0 ? (
          <EmptyState>No churn events in this period.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>User</th>
                <th className={TH_CLASS}>Change</th>
                <th className={TH_CLASS}>Reason</th>
                <th className={TH_CLASS}>Date</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className={TR_CLASS}>
                  <td className={TD_CLASS}>
                    <Link
                      href={`/admin/users/${e.user_id}`}
                      className={`${LINK_CLASS} font-mono text-xs`}
                    >
                      {e.user_id.slice(0, 8)}…
                    </Link>
                  </td>
                  <td className={TD_CLASS}>
                    <TierChange from={e.from_tier} to={e.to_tier} />
                  </td>
                  <td className={`${TD_CLASS} text-zinc-400`}>{e.reason ?? "—"}</td>
                  <td className={`${TD_CLASS} text-zinc-500 whitespace-nowrap`}>{formatDateTime(e.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </Page>
  );
}
