"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Link from "next/link";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  adminApi,
  type BillingRecentOrder,
  type BillingSummaryResponse,
  type OverviewResponse,
} from "@/app/lib/admin-client";
import { useMeta } from "@/app/lib/use-meta";
import { ChartTooltip } from "@/app/components/ChartTooltip";
import {
  formatBytes,
  formatMoney,
  relTime,
  shortDay,
} from "@/app/lib/format";
import {
  Badge,
  buttonClass,
  cx,
  EmptyState,
  MUTED_LINK_CLASS,
  Notice,
  Page,
  PageHeader,
  Section,
  StatCard,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TIER_HEX,
  TierBadge,
  TierChange,
  type Tone,
  TR_CLASS,
} from "@/app/components/ui";

const CHURN_HEX = "#f87171";
const GRID = "#1e1e2e";
const AXIS = "#52525b";

export function HomeDashboard({
  initialData,
}: {
  initialData: OverviewResponse;
}) {
  const qc = useQueryClient();
  const meta = useMeta();
  const selfHosted = meta.self_hosted;

  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => adminApi.overview.get(),
    initialData,
    refetchInterval: 60_000,
  });

  const billingQ = useQuery({
    queryKey: ["billing-summary"],
    queryFn: () => adminApi.billing.summary(),
    refetchInterval: 60_000,
    enabled: !selfHosted,
  });

  const refreshBilling = useMutation({
    mutationFn: () => adminApi.billing.summary({ refresh: true }),
    onSuccess: (data) => {
      qc.setQueryData(["billing-summary"], data);
      if (data.last_error) toast.error(`Stripe refresh: ${data.last_error}`);
      else toast.success("Stripe data refreshed");
    },
    onError: () => toast.error("Stripe refresh failed"),
  });

  const data = overview.data;
  if (!data) {
    return (
      <Page>
        <Notice tone="error">Failed to load the overview.</Notice>
      </Page>
    );
  }

  const billingData = billingQ.data;
  const billingMetrics = billingData?.metrics ?? null;
  const billingCurrency = billingMetrics?.currency ?? "USD";

  // Build merged signups-vs-churn series for the chart.
  const series = data.signups_series.map((s, i) => ({
    day: s.day,
    label: shortDay(s.day),
    signups: s.count,
    churn: data.churn_series[i]?.count ?? 0,
  }));

  // Tolerate a server that predates the activity fields (rollback, or dashboard
  // deployed ahead of the API) — the row reads as zeroes rather than throwing.
  const active7d = data.active_7d ?? 0;
  const active30d = data.active_30d ?? 0;
  const neverSeen = data.never_seen ?? 0;

  // Accounts that have been stamped at least once. Percentages are taken against
  // this rather than total_users, so accounts that predate last_seen_on (or have
  // not reconnected since) don't read as dormant when they simply aren't counted.
  const countedUsers = data.total_users - neverSeen;
  const activeSub = (n: number) =>
    countedUsers > 0
      ? `${Math.round((n / countedUsers) * 100)}% of ${countedUsers.toLocaleString()} counted`
      : "no accounts counted yet";

  const tierPieData = [
    { key: "free", name: "Free", value: data.tier_breakdown.free },
    { key: "pro", name: "Pro", value: data.tier_breakdown.pro },
    { key: "pro_trial", name: "Pro Trial", value: data.tier_breakdown.pro_trial },
    { key: "teams", name: "Teams", value: data.tier_breakdown.teams },
    { key: "teams_trial", name: "Teams Trial", value: data.tier_breakdown.teams_trial ?? 0 },
    { key: "business", name: "Business", value: data.tier_breakdown.business },
  ]
    .filter((d) => d.value > 0)
    .map((d) => ({ ...d, color: TIER_HEX[d.key] }));

  const blobBytes = data.total_blob_gb * 1024 ** 3;
  const money = (cents: number | undefined) =>
    cents === undefined ? "—" : formatMoney(cents, billingCurrency);
  const balance = billingMetrics?.balance_this_month;
  const balanceMoney = (cents: number) => formatMoney(cents, balance?.currency || billingCurrency);

  return (
    <Page width="max-w-7xl">
      <PageHeader
        eyebrow="overview"
        title="Server at a glance"
        description={
          <>
            {selfHosted
              ? "Activity from the local database, self-hosted mode."
              : "Revenue live from Stripe, activity from the local database."}
            {overview.isFetching && <span className="ml-2 text-zinc-600">syncing…</span>}
          </>
        }
        actions={
          !selfHosted && (
            <BillingRefreshControl
              billing={billingData ?? null}
              fetchedAt={billingQ.dataUpdatedAt}
              refreshing={refreshBilling.isPending}
              onRefresh={() => refreshBilling.mutate()}
            />
          )
        }
      />

      <div className="space-y-3">
      {/* Headline figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {selfHosted ? (
          <StatCard
            label="Total users"
            value={data.total_users.toLocaleString()}
            sub={`${data.signups_30d} new in 30 days`}
            tone="cyan"
          />
        ) : (
          <>
            <StatCard
              label="MRR"
              value={money(billingMetrics?.mrr_cents)}
              sub={
                billingMetrics
                  ? `${formatMoney(billingMetrics.mrr_cents * 12, billingCurrency)} ARR`
                  : billingQ.isLoading
                    ? "loading…"
                    : billingData?.last_error
                      ? "error, see refresh"
                      : "no data yet"
              }
              tone="emerald"
            />
            <StatCard
              label="Paying subscribers"
              value={billingMetrics?.paying_count ?? "—"}
              sub={
                billingMetrics
                  ? `${billingMetrics.on_trial_count} on trial · ${billingMetrics.past_due_count} past due`
                  : undefined
              }
              tone="cyan"
            />
          </>
        )}
        <StatCard
          label="Active trials"
          value={data.trials_active}
          sub={
            data.trials_expiring_7d > 0
              ? `${data.trials_expiring_7d} expiring in 7 days`
              : "none expiring soon"
          }
          tone={data.trials_expiring_7d > 0 ? "amber" : "neutral"}
        />
        <StatCard
          label="Churn · 30 days"
          value={data.churn_30d}
          sub={data.signups_30d > 0 ? `against ${data.signups_30d} signups` : "no signups"}
          tone={data.churn_30d > data.signups_30d ? "red" : "neutral"}
        />
        {selfHosted && (
          <StatCard
            label="Sync storage"
            value={formatBytes(blobBytes)}
            sub="encrypted blobs on this server"
          />
        )}
      </div>

      {/* Stripe: revenue, failures, refunds, mix */}
      {!selfHosted && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Revenue this month"
            value={money(billingMetrics?.revenue_this_month_cents)}
            sub="paid by customers, tax included"
            tone="emerald"
          />
          <StatCard
            label="Failed payments · 30d"
            value={billingMetrics?.failed_payments_30d ?? "—"}
            sub="failed subscription invoices"
            tone={billingMetrics && billingMetrics.failed_payments_30d > 0 ? "red" : "neutral"}
          />
          <StatCard
            label="Refunds · 30d"
            value={money(billingMetrics?.refunds_30d_cents)}
            sub="refunded amount"
            tone={billingMetrics && billingMetrics.refunds_30d_cents > 0 ? "amber" : "neutral"}
          />
          <StatCard
            label="MRR split"
            value={money(billingMetrics?.mrr_monthly_cents)}
            sub={
              billingMetrics
                ? `monthly · annual ${formatMoney(billingMetrics.mrr_annual_cents, billingCurrency)} normalised`
                : undefined
            }
          />
        </div>
      )}

      {!selfHosted && balance && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Net this month"
            value={balanceMoney(balance.net_cents)}
            sub={`left of ${balanceMoney(balance.collected_cents)} collected${
              balance.other_cents ? ` · ${balanceMoney(balance.other_cents)} adjustments` : ""
            }`}
            tone="emerald"
          />
          <StatCard label="Tax withheld" value={balanceMoney(balance.tax_cents)} sub="VAT and sales tax, paid by Stripe" />
          <StatCard label="Stripe fees" value={balanceMoney(balance.fees_cents)} sub="payments, conversion, disputes" />
          <StatCard
            label="Refunds and disputes"
            value={balanceMoney(balance.refunds_cents)}
            sub="returned this month"
            tone={balance.refunds_cents > 0 ? "amber" : "neutral"}
          />
        </div>
      )}

      {/* Account activity, coarse: one date per account in users.last_seen_on */}
      <section className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard label="Active · 30 days" value={active30d.toLocaleString()} sub={activeSub(active30d)} tone="cyan" />
          <StatCard label="Active · 7 days" value={active7d.toLocaleString()} sub={activeSub(active7d)} />
          <StatCard
            label="Not yet counted"
            value={neverSeen.toLocaleString()}
            sub="no reconnect since tracking shipped"
            tone={neverSeen > 0 ? "amber" : "neutral"}
          />
        </div>
        <p className="text-xs text-zinc-600 max-w-3xl leading-relaxed">
          Activity is a single date per account, overwritten on each use and stamped when the
          app opens a sync stream or refreshes its session. It records that an account was used
          on a given day, not what was done or when. Accounts that have not reconnected since
          this shipped are left out of the percentages rather than counted as inactive.
        </p>
      </section>
      </div>

      <Section
        title="signups vs churn · 90 days"
        right={
          <div className="flex flex-wrap gap-4 text-xs">
            <Legend color={TIER_HEX.pro} label={`Signups · 7d ${data.signups_7d} · 30d ${data.signups_30d}`} />
            <Legend color={CHURN_HEX} label={`Churn · 7d ${data.churn_7d} · 30d ${data.churn_30d}`} />
          </div>
        }
      >
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gSignups" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={TIER_HEX.pro} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={TIER_HEX.pro} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gChurn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHURN_HEX} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={CHURN_HEX} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={GRID} strokeDasharray="2 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke={AXIS}
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: GRID }}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#2c2c40" }} />
              <Area type="monotone" dataKey="signups" stroke={TIER_HEX.pro} strokeWidth={1.5} fill="url(#gSignups)" />
              <Area type="monotone" dataKey="churn" stroke={CHURN_HEX} strokeWidth={1.5} fill="url(#gChurn)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Section>

      <div className={`grid grid-cols-1 ${selfHosted ? "lg:grid-cols-2" : "lg:grid-cols-3"} gap-6`}>
        {!selfHosted && (
          <Section title="subscription health">
            {!billingMetrics ? (
              <EmptyState>{billingData?.last_error ?? "Loading from Stripe…"}</EmptyState>
            ) : (
              <ul className="divide-y divide-line text-sm">
                <MetricRow label="Active" value={billingMetrics.paying_count.toLocaleString()} />
                <MetricRow label="On trial" value={billingMetrics.on_trial_count.toLocaleString()} />
                <MetricRow
                  label="Past due"
                  value={billingMetrics.past_due_count.toLocaleString()}
                  tone={billingMetrics.past_due_count > 0 ? "red" : undefined}
                />
                <MetricRow
                  label="Cancelled, active until period end"
                  value={billingMetrics.cancelled_active_count.toLocaleString()}
                  tone={billingMetrics.cancelled_active_count > 0 ? "amber" : undefined}
                />
              </ul>
            )}
          </Section>
        )}

        <Section title="tier distribution">
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 items-center">
            <div className="h-36 w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tierPieData}
                    dataKey="value"
                    innerRadius={36}
                    outerRadius={62}
                    paddingAngle={2}
                    stroke="#111118"
                    strokeWidth={2}
                  >
                    {tierPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-sm w-full min-w-0">
              {tierPieData.map((d) => (
                <li key={d.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="size-2 rounded-full shrink-0" style={{ background: d.color }} />
                    <span className="text-zinc-400 truncate">{d.name}</span>
                  </span>
                  <span className="text-white tabular-nums">{d.value.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Section title="storage and housekeeping">
          <ul className="divide-y divide-line text-sm">
            <MetricRow label="Sync blob storage" value={formatBytes(blobBytes)} />
            <MetricRow label="Total users" value={data.total_users.toLocaleString()} />
            <MetricRow
              label="Pending deletion"
              value={data.deleted_pending}
              tone={data.deleted_pending > 0 ? "red" : undefined}
              link={data.deleted_pending > 0 ? "/admin/users?deleted=only" : undefined}
            />
            {!selfHosted && (
              <MetricRow label="Paid conversion" value={`${data.conversion_pct.toFixed(1)}%`} />
            )}
          </ul>
        </Section>
      </div>

      {!selfHosted && (
        <Section
          title="recent orders"
          flush
          right={
            <Link
              href="https://dashboard.stripe.com/payments"
              target="_blank"
              rel="noreferrer"
              className={`${MUTED_LINK_CLASS} inline-flex items-center gap-1`}
            >
              Stripe <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          {!billingMetrics ? (
            <EmptyState>{billingData?.last_error ?? "Loading…"}</EmptyState>
          ) : billingMetrics.recent_orders.length === 0 ? (
            <EmptyState>No orders yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {billingMetrics.recent_orders.map((o) => (
                <OrderRow key={o.id} order={o} />
              ))}
            </ul>
          )}
        </Section>
      )}

      {!selfHosted && (
        <Section
          title="promo funnel · 30 days"
          flush
          right={
            <span className="text-xs text-zinc-500 tabular-nums">
              {data.trials_activated_30d ?? 0} activated · {data.trial_to_paid_30d ?? 0} now paying
            </span>
          }
        >
          {(data.promo_funnel ?? []).length === 0 ? (
            <EmptyState>No promo events yet.</EmptyState>
          ) : (
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Promo</th>
                  <th className={TH_CLASS}>Source</th>
                  <th className={cx(TH_CLASS, "text-right")}>Shown</th>
                  <th className={cx(TH_CLASS, "text-right")}>Clicked</th>
                  <th className={cx(TH_CLASS, "text-right")}>Activated</th>
                </tr>
              </thead>
              <tbody>
                {(data.promo_funnel ?? []).map((r) => (
                  <tr key={`${r.promo}/${r.source}`} className={TR_CLASS}>
                    <td className={`${TD_CLASS} text-zinc-200`}>{r.promo}</td>
                    <td className={`${TD_CLASS} text-zinc-500`}>{r.source}</td>
                    <td className={`${TD_CLASS} text-right tabular-nums text-zinc-300`}>{r.shown}</td>
                    <td className={`${TD_CLASS} text-right tabular-nums text-zinc-300`}>{r.clicked}</td>
                    <td className={`${TD_CLASS} text-right tabular-nums text-white`}>{r.activated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section
          title="recent signups"
          flush
          right={<SeeAll href="/admin/users" />}
        >
          {data.recent_signups.length === 0 ? (
            <EmptyState>No signups yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {data.recent_signups.map((u) => (
                <li key={u.id}>
                  <Link
                    href={`/admin/users?u=${u.id}`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-raised/60 transition-colors"
                  >
                    <span className="text-zinc-200 truncate">{u.email}</span>
                    <span className="flex items-center gap-3 shrink-0">
                      <TierBadge tier={u.subscription_tier} />
                      <span className="text-zinc-600 text-xs tabular-nums w-8 text-right">
                        {relTime(u.created_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="recent churn" flush right={<SeeAll href="/admin/churn" />}>
          {data.recent_churn.length === 0 ? (
            <EmptyState>No churn events.</EmptyState>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {data.recent_churn.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/admin/users?u=${c.user_id}`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-raised/60 transition-colors"
                  >
                    <span className="text-zinc-400 truncate font-mono text-xs">
                      {c.user_id.slice(0, 8)}…
                    </span>
                    <span className="flex items-center gap-2 shrink-0 min-w-0">
                      <TierChange from={c.from_tier} to={c.to_tier} />
                      {c.reason && (
                        <span className="text-zinc-500 text-xs truncate max-w-[120px]" title={c.reason}>
                          {c.reason}
                        </span>
                      )}
                      <span className="text-zinc-600 text-xs tabular-nums w-8 text-right">
                        {relTime(c.created_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Page>
  );
}

// ─── Subcomponents ────────────────────────────────────────────────────────────

const VALUE_TONE: Partial<Record<Tone, string>> = {
  red: "text-red-300",
  amber: "text-amber-300",
};

function MetricRow({
  label,
  value,
  tone,
  link,
}: {
  label: string;
  value: string | number;
  tone?: "red" | "amber";
  link?: string;
}) {
  const content = (
    <span className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-zinc-500">{label}</span>
      <span className={`${(tone && VALUE_TONE[tone]) ?? "text-white"} tabular-nums`}>{value}</span>
    </span>
  );
  return (
    <li>
      {link ? (
        <Link href={link} className="block -mx-2 px-2 rounded-lg hover:bg-raised transition-colors">
          {content}
        </Link>
      ) : (
        content
      )}
    </li>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link href={href} className={MUTED_LINK_CLASS}>
      See all →
    </Link>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-zinc-500">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function BillingRefreshControl({
  billing,
  fetchedAt,
  refreshing,
  onRefresh,
}: {
  billing: BillingSummaryResponse | null;
  /** When the dashboard last fetched the summary (React Query's dataUpdatedAt). */
  fetchedAt: number;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const refreshedAt = billing?.refreshed_at;
  const busy = refreshing || billing?.refreshing;
  // Both measured against the fetch, not the render clock: the label and the
  // stale flag agree, and a render stays pure.
  const fresh = refreshedAt
    ? relTime(refreshedAt, { ago: true, now: fetchedAt })
    : busy
      ? "refreshing…"
      : "never";
  const stale = refreshedAt && fetchedAt - Date.parse(refreshedAt) > 10 * 60_000;
  return (
    <>
      <span className="text-xs text-zinc-500">
        Stripe <span className={stale ? "text-amber-300" : "text-zinc-300"}>{fresh}</span>
      </span>
      <button type="button" onClick={onRefresh} disabled={!!busy} className={buttonClass("secondary", "sm")}>
        <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} aria-hidden />
        Refresh
      </button>
    </>
  );
}

const ORDER_TONE: Record<string, Tone> = {
  paid: "emerald",
  refunded: "amber",
  pending: "neutral",
  failed: "red",
  cancelled: "neutral",
};

function OrderRow({ order }: { order: BillingRecentOrder }) {
  const status = order.refunded ? "refunded" : order.status;
  return (
    <li className="px-5 py-3 flex items-center justify-between gap-3">
      <span className="text-zinc-200 truncate min-w-0">
        {order.email ?? <span className="text-zinc-600">no email</span>}
      </span>
      <span className="flex items-center gap-3 shrink-0">
        <Badge tone={ORDER_TONE[status] ?? "neutral"}>{status}</Badge>
        <span className="text-white tabular-nums">{formatMoney(order.total_cents, order.currency)}</span>
        <span className="text-zinc-600 text-xs tabular-nums w-8 text-right">{relTime(order.created_at)}</span>
      </span>
    </li>
  );
}
