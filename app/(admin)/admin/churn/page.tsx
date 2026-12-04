import Link from "next/link";
import { Download } from "lucide-react";
import { formatDateTime, shortDay } from "@/app/lib/format";
import {
  buttonClass,
  cx,
  EmptyState,
  Field,
  INPUT_CLASS,
  LINK_CLASS,
  Notice,
  Page,
  PageHeader,
  Section,
  StatCard,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TierChange,
  TR_CLASS,
} from "@/app/components/ui";
import { ChurnChart } from "./ChurnChart";
import { churnRange, loadChurn, type ChurnEvent } from "./churn-data";

export const dynamic = "force-dynamic";

/** One bar per UTC day in the range, so quiet days show as gaps instead of vanishing. */
function perDay(events: ChurnEvent[], from: string, to: string) {
  const counts = new Map<string, { downgrades: number; other: number }>();
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    counts.set(d.toISOString().slice(0, 10), { downgrades: 0, other: 0 });
  }
  for (const e of events) {
    const day = counts.get(new Date(e.created_at).toISOString().slice(0, 10));
    if (!day) continue;
    if (e.to_tier === "free") day.downgrades++;
    else day.other++;
  }
  // Show the year on the axis when the range crosses one.
  const withYear = from.slice(0, 4) !== to.slice(0, 4);
  return [...counts].map(([day, c]) => ({
    label: withYear ? `${day.slice(0, 4)} ${shortDay(`${day}T12:00:00Z`)}` : shortDay(`${day}T12:00:00Z`),
    ...c,
  }));
}

/** How often each from → to change happened, most frequent first. */
function transitions(events: ChurnEvent[]) {
  const counts = new Map<string, { from: string; to: string; count: number }>();
  for (const e of events) {
    const key = `${e.from_tier}→${e.to_tier}`;
    const entry = counts.get(key) ?? { from: e.from_tier, to: e.to_tier, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

export default async function ChurnPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const range = churnRange(await searchParams);
  const loaded = await loadChurn(range);
  const events = loaded ?? [];
  const toFree = events.filter((e) => e.to_tier === "free").length;
  const users = new Set(events.map((e) => e.user_id)).size;
  const exportHref = `/admin/churn/export?${new URLSearchParams({ from: range.from, to: range.to })}`;

  return (
    <Page>
      <PageHeader
        eyebrow="churn"
        title="Tier changes"
        description={`Whole UTC days from ${range.from} to ${range.to}.`}
        actions={
          events.length > 0 && (
            <a href={exportHref} className={buttonClass("secondary", "sm")}>
              <Download className="size-3.5" aria-hidden />
              CSV
            </a>
          )
        }
      />

      <form method="GET" className="flex flex-wrap gap-3 items-end">
        <Field label="From (UTC)" htmlFor="from">
          <input id="from" name="from" type="date" defaultValue={range.from} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <Field label="To (UTC)" htmlFor="to">
          <input id="to" name="to" type="date" defaultValue={range.to} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <button type="submit" className={buttonClass("primary")}>
          Apply
        </button>
      </form>

      {range.note && <Notice tone="warning">{range.note}</Notice>}

      {loaded === null ? (
        <Notice tone="error">The Voltius server did not return churn events for this range.</Notice>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <StatCard label="Tier changes" value={events.length.toLocaleString()} sub={`${users.toLocaleString()} accounts`} />
            <StatCard
              label="Down to free"
              value={toFree.toLocaleString()}
              sub={events.length > 0 ? `${Math.round((toFree / events.length) * 100)}% of all changes` : "none"}
              tone={toFree > 0 ? "red" : "neutral"}
            />
            <StatCard
              label="Other changes"
              value={(events.length - toFree).toLocaleString()}
              sub="trial ends, upgrades, tier swaps"
              tone="violet"
            />
          </div>

          {events.length > 0 && (
            <>
              <Section title="per day">
                <ChurnChart data={perDay(events, range.from, range.to)} />
              </Section>

              <Section title="changes by tier" flush>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TH_CLASS}>Change</th>
                      <th className={cx(TH_CLASS, "text-right")}>Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transitions(events).map((t) => (
                      <tr key={`${t.from}→${t.to}`} className={TR_CLASS}>
                        <td className={TD_CLASS}>
                          <TierChange from={t.from} to={t.to} />
                        </td>
                        <td className={`${TD_CLASS} text-right tabular-nums text-zinc-200`}>
                          {t.count.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Section>
            </>
          )}

          <Section title="events" flush>
            {events.length === 0 ? (
              <EmptyState>No tier changes in this period.</EmptyState>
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
                        <Link href={`/admin/users/${e.user_id}`} className={`${LINK_CLASS} font-mono text-xs`}>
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
          </Section>
        </>
      )}
    </Page>
  );
}
