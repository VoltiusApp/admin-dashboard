import { adminFetch, API_URL } from "@/app/lib/admin-api";
import { getMeta } from "@/app/lib/get-meta";
import type { ServerMeta } from "@/app/lib/admin-client";
import { formatBytes } from "@/app/lib/format";
import { metric, parsePrometheus, sumBy, type Sample } from "@/app/lib/prometheus";
import {
  Badge,
  EmptyState,
  Notice,
  Page,
  PageHeader,
  Row,
  Section,
  StatCard,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
  cx,
} from "@/app/components/ui";

export const dynamic = "force-dynamic";

interface DeepHealth {
  database: "ok" | "unreachable";
  pool_size: number;
  pool_idle: number;
}

// Server switches worth knowing as an admin, in the order they matter. Each one
// returns its state and what that means, following the server code.
const SETTINGS: { label: string; read: (m: ServerMeta) => { on?: boolean; text: string } }[] = [
  {
    label: "Registration",
    read: (m) => ({
      on: m.registration_enabled,
      text: m.registration_enabled
        ? "Anyone can create an account."
        : "Open sign-up is closed; accounts come only from team invitations or enrolment tokens.",
    }),
  },
  {
    label: "Email delivery",
    read: (m) => ({
      on: m.email_delivery,
      text: m.email_delivery
        ? "The server sends email."
        : "No mail is sent: new accounts count as verified, invitations are not mailed and enrolment tokens need approval.",
    }),
  },
  {
    label: "Two-factor",
    read: (m) => ({
      on: m.two_factor,
      text: m.two_factor ? "Accounts can enrol a second factor." : "No encryption key for second factors is set.",
    }),
  },
  {
    label: "Passkeys",
    read: (m) => ({
      on: m.passkeys,
      text: m.passkeys ? "Passkeys work as a second factor." : "Needs a relying party and the web portal.",
    }),
  },
  {
    label: "Team invites",
    read: (m) => ({
      on: m.team_invites_enabled,
      text: m.team_invites_enabled ? "Teams can invite members." : "Team invites are switched off.",
    }),
  },
  {
    // The server applies it only while it sends no email (routes/auth.rs).
    label: "Handles from email",
    read: (m) => {
      if (m.handles_from_email === undefined) return { text: "" };
      const effective = m.handles_from_email && !m.email_delivery;
      return {
        on: effective,
        text: effective
          ? "New accounts get a handle from their email address, or a generated one if that is taken or invalid."
          : m.handles_from_email
            ? "Switched on, but it has no effect while the server sends email. New accounts get a generated handle."
            : "New accounts get a generated handle.",
      };
    },
  },
  {
    label: "Billing",
    read: (m) => ({
      on: m.billing_enabled,
      text: m.billing_enabled ? "Paid plans through Lemon Squeezy." : "No billing; every account gets the top plan.",
    }),
  },
];

async function loadMetrics(): Promise<{ samples: Sample[] | null; status?: number }> {
  try {
    const res = await adminFetch("/metrics", { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { samples: null, status: res.status };
    return { samples: parsePrometheus(await res.text()) };
  } catch {
    return { samples: null };
  }
}

async function loadHealth(): Promise<DeepHealth | null> {
  try {
    const res = await fetch(`${API_URL}/health/deep`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    // 503 still carries the JSON body, with database "unreachable"; anything else is not this endpoint.
    if (res.status !== 200 && res.status !== 503) return null;
    const body = (await res.json()) as Partial<DeepHealth>;
    if (typeof body.pool_size !== "number" || typeof body.pool_idle !== "number") return null;
    return body as DeepHealth;
  } catch {
    return null;
  }
}

export default async function SystemPage() {
  const [meta, { samples, status }, health] = await Promise.all([getMeta(), loadMetrics(), loadHealth()]);

  const build = samples && metric(samples, "voltius_build_info")[0];
  const blobBytes = samples && metric(samples, "voltius_sync_blobs_bytes")[0]?.value;
  const byStatus = samples ? sumBy(samples, "voltius_http_requests_total", "status") : new Map<string, number>();
  const total = [...byStatus.values()].reduce((a, b) => a + b, 0);
  const statusClass = (c: string) =>
    [...byStatus].filter(([s]) => s.startsWith(c)).reduce((a, [, n]) => a + n, 0);
  const errors5xx = statusClass("5");
  const paths = samples ? topPaths(samples) : [];

  return (
    <Page>
      <PageHeader
        eyebrow="system"
        title="Server health"
        description="Live from the Voltius server. Request counts start at zero whenever the server restarts and include this page's own calls and uptime checks."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Version"
          value={build?.labels.version ?? "—"}
          sub={build?.labels.sha && build.labels.sha !== "unknown" ? `commit ${build.labels.sha.slice(0, 7)}` : "commit unknown"}
          tone="cyan"
        />
        <StatCard
          label="Database"
          value={health ? (health.database === "ok" ? "OK" : "Unreachable") : "—"}
          sub={health ? `${health.pool_size - health.pool_idle} of ${health.pool_size} connections in use` : "health check failed"}
          tone={health?.database === "ok" ? "emerald" : "red"}
        />
        <StatCard
          label="Sync storage"
          value={blobBytes !== undefined && blobBytes !== null ? formatBytes(blobBytes) : "—"}
          sub="sync_blobs table, refreshed every 5 min"
        />
        <StatCard
          label="Server errors"
          value={samples ? errors5xx.toLocaleString() : "—"}
          sub={total > 0 ? `${((errors5xx / total) * 100).toFixed(2)}% of ${total.toLocaleString()} requests` : "no requests counted yet"}
          tone={errors5xx > 0 ? "red" : "neutral"}
        />
      </div>

      {!samples && (
        <Notice tone="warning" title="Metrics unavailable">
          {status === 401 || status === 403
            ? "The server rejected the admin key for /metrics."
            : `GET /metrics failed${status ? ` with ${status}` : ""}. Version, storage and request numbers are missing.`}
        </Notice>
      )}

      {samples && (
        <Section
          title="requests since start"
          flush
          right={
            <span className="flex flex-wrap gap-1.5">
              {(["2", "3", "4", "5"] as const).map((c) => (
                <Badge key={c} tone={c === "5" ? "red" : c === "4" ? "amber" : c === "2" ? "emerald" : "neutral"}>
                  {c}xx {statusClass(c).toLocaleString()}
                </Badge>
              ))}
            </span>
          }
        >
          {paths.length === 0 ? (
            <EmptyState>No requests counted yet.</EmptyState>
          ) : (
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Route</th>
                  <th className={cx(TH_CLASS, "text-right")}>Requests</th>
                  <th className={cx(TH_CLASS, "text-right")}>Errors</th>
                  <th className={cx(TH_CLASS, "text-right")}>Avg time</th>
                </tr>
              </thead>
              <tbody>
                {paths.map((p) => (
                  <tr key={`${p.method} ${p.path}`} className={TR_CLASS}>
                    <td className={`${TD_CLASS} font-mono text-xs text-zinc-300 whitespace-nowrap`}>
                      <span className="text-zinc-500 mr-2">{p.method}</span>
                      {p.path}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums text-zinc-200`}>{p.count.toLocaleString()}</td>
                    <td className={cx(TD_CLASS, "text-right tabular-nums", p.errors > 0 ? "text-red-300" : "text-zinc-600")}>
                      {p.errors.toLocaleString()}
                    </td>
                    <td className={`${TD_CLASS} text-right tabular-nums text-zinc-400 whitespace-nowrap`}>
                      {p.avgMs === null ? "—" : `${p.avgMs.toFixed(p.avgMs < 10 ? 1 : 0)} ms`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      )}

      <Section title="server settings">
        <div className="divide-y divide-line">
          {SETTINGS.map(({ label, read }) => {
            const { on, text } = read(meta);
            return (
              <Row
                key={label}
                label={label}
                actions={on === undefined ? <Badge>unknown</Badge> : <Badge tone={on ? "emerald" : "neutral"}>{on ? "on" : "off"}</Badge>}
              >
                <span className="text-zinc-400">{on === undefined ? "This server does not report it." : text}</span>
              </Row>
            );
          })}
        </div>
      </Section>
    </Page>
  );
}

interface PathStats {
  method: string;
  path: string;
  count: number;
  errors: number;
  avgMs: number | null;
}

/** The 15 busiest routes, with 5xx count and mean duration from the histogram. */
function topPaths(samples: Sample[]): PathStats[] {
  const stats = new Map<string, PathStats>();
  const key = (s: Sample) => `${s.labels.method} ${s.labels.path}`;
  for (const s of metric(samples, "voltius_http_requests_total")) {
    const entry = stats.get(key(s)) ?? { method: s.labels.method ?? "", path: s.labels.path ?? "", count: 0, errors: 0, avgMs: null };
    entry.count += s.value;
    if (s.labels.status?.startsWith("5")) entry.errors += s.value;
    stats.set(key(s), entry);
  }
  const sum = new Map(metric(samples, "voltius_http_request_duration_seconds_sum").map((s) => [key(s), s.value]));
  for (const s of metric(samples, "voltius_http_request_duration_seconds_count")) {
    const entry = stats.get(key(s));
    const total = sum.get(key(s));
    if (entry && total !== undefined && s.value > 0) entry.avgMs = (total / s.value) * 1000;
  }
  return [...stats.values()].sort((a, b) => b.count - a.count).slice(0, 15);
}
