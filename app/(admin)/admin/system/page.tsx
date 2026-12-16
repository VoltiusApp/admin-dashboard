import Link from "next/link";
import { adminFetch, API_URL } from "@/app/lib/admin-api";
import { getMeta } from "@/app/lib/get-meta";
import type { ServerMeta } from "@/app/lib/admin-client";
import { formatBytes, relTime } from "@/app/lib/format";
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
  DATE_TD_CLASS,
  MUTED_LINK_CLASS,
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

/** One entry of /v1/admin/instances; the numbers are missing when `error` is set. */
interface Instance {
  id: string;
  internal_url: string;
  started_at: string;
  draining: boolean;
  serving: boolean;
  version?: string;
  pool_size?: number;
  pool_idle?: number;
  requests_total?: number;
  errors_5xx?: number;
  metrics?: string;
  error?: string | null;
}

interface ServerNumbers {
  /** null when the server predates /v1/admin/instances and /metrics was read instead. */
  instances: Instance[] | null;
  samples: Sample[] | null;
  path: string;
  status?: number;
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
    label: "Handles from email",
    read: (m) => {
      if (m.handles_from_email === undefined) return { text: "" };
      return {
        on: m.handles_from_email,
        text: !m.handles_from_email
          ? "New accounts get a generated handle."
          : m.email_delivery
            ? "New accounts get a handle from their email address once they verify it, unless they picked one."
            : "New accounts get a handle from their email address, or a generated one if that is taken or invalid.",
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

async function timedGet<T>(path: string, read: (res: Response) => Promise<T>): Promise<{ value: T | null; status?: number }> {
  try {
    const res = await adminFetch(path, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { value: null, status: res.status };
    return { value: await read(res) };
  } catch {
    return { value: null };
  }
}

async function loadServer(): Promise<ServerNumbers> {
  const listed = await timedGet("/v1/admin/instances", (res) => res.json() as Promise<Instance[]>);
  if (listed.status !== 404) {
    const instances = listed.value;
    const samples = instances && instances.flatMap((i) => (i.metrics ? parsePrometheus(i.metrics) : []));
    return { instances, samples, path: "/v1/admin/instances", status: listed.status };
  }
  const metrics = await timedGet("/metrics", async (res) => parsePrometheus(await res.text()));
  return { instances: null, samples: metrics.value, path: "/metrics", status: metrics.status };
}

/** Pool size and idle connections summed over the instances that answered, else as /health/deep reports them. */
function poolInUse(instances: Instance[] | null, health: DeepHealth | null): { size: number; idle: number } | null {
  const answered = instances?.filter((i) => i.pool_size !== undefined && i.pool_idle !== undefined) ?? [];
  if (answered.length > 0) {
    return answered.reduce((t, i) => ({ size: t.size + (i.pool_size ?? 0), idle: t.idle + (i.pool_idle ?? 0) }), { size: 0, idle: 0 });
  }
  return health && { size: health.pool_size, idle: health.pool_idle };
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
  const [meta, { instances, samples, path, status }, health] = await Promise.all([getMeta(), loadServer(), loadHealth()]);

  const builds = samples ? metric(samples, "voltius_build_info") : [];
  const versions = [...new Set(builds.map((b) => b.labels.version ?? "—"))];
  const shas = [...new Set(builds.map((b) => b.labels.sha).filter((sha): sha is string => !!sha && sha !== "unknown"))];
  const pool = poolInUse(instances, health);
  const unanswered = instances?.filter((i) => i.error) ?? [];
  const noInstance = instances?.length === 0;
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
        description="Live from the Voltius server, summed over its instances. Request counts start at zero whenever an instance restarts and include this page's own calls and uptime checks."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Version"
          value={versions.length > 0 ? versions.join(" / ") : "—"}
          sub={
            versions.length > 1 ? (
              <Badge tone="amber" title="Expected while a rolling deploy is under way">versions differ</Badge>
            ) : shas.length > 0 ? (
              `commit ${shas.map((sha) => sha.slice(0, 7)).join(" / ")}`
            ) : (
              "commit unknown"
            )
          }
          tone="cyan"
        />
        <StatCard
          label="Database"
          value={health ? (health.database === "ok" ? "OK" : "Unreachable") : "—"}
          sub={
            health
              ? pool
                ? `${pool.size - pool.idle} of ${pool.size} connections in use`
                : "pool size unknown"
              : "health check failed"
          }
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
            ? `The server rejected the admin key for ${path}.`
            : `GET ${path} failed${status ? ` with ${status}` : ""}. Version, storage and request numbers are missing.`}
        </Notice>
      )}

      {noInstance && (
        <Notice tone="warning" title="No instance reported">
          The server lists no instance with a fresh lease, so there are no version, pool or request numbers to show.
        </Notice>
      )}

      {unanswered.length > 0 && (
        <Notice tone="warning" title={`${unanswered.length} ${unanswered.length === 1 ? "instance" : "instances"} not answering`}>
          Numbers from an instance that does not answer are missing from the totals. During a rolling deploy, an instance
          still on an older release answers 404.
        </Notice>
      )}

      {instances && instances.length > 0 && (
        <Section title="instances" flush>
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Instance</th>
                <th className={TH_CLASS}>Version</th>
                <th className={TH_CLASS}>Started</th>
                <th className={TH_CLASS}>State</th>
                <th className={cx(TH_CLASS, "text-right")}>Pool</th>
                <th className={cx(TH_CLASS, "text-right")}>Requests</th>
                <th className={cx(TH_CLASS, "text-right")}>5xx</th>
              </tr>
            </thead>
            <tbody>
              {instances.map((i) => (
                <tr key={i.id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-300 whitespace-nowrap`} title={`${i.id} at ${i.internal_url}`}>
                    {i.id.slice(0, 8)}
                    {i.serving && <span className="text-zinc-500 ml-2">answered</span>}
                  </td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-300 whitespace-nowrap`}>{i.version ?? "—"}</td>
                  <td className={DATE_TD_CLASS} title={new Date(i.started_at).toLocaleString()}>
                    {relTime(i.started_at, { ago: true })}
                  </td>
                  <td className={TD_CLASS}>
                    <span className="flex flex-wrap gap-1.5">
                      {i.error ? (
                        <Badge tone="red" title={i.error}>unreachable</Badge>
                      ) : (
                        <Badge tone="emerald">up</Badge>
                      )}
                      {i.draining && <Badge tone="amber">draining</Badge>}
                    </span>
                    {i.error && <p className="text-xs text-red-300 mt-1.5 break-words">{i.error}</p>}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums text-zinc-400 whitespace-nowrap`}>
                    {i.pool_size !== undefined && i.pool_idle !== undefined ? `${i.pool_size - i.pool_idle} / ${i.pool_size}` : "—"}
                  </td>
                  <td className={`${TD_CLASS} text-right tabular-nums text-zinc-200`}>{i.requests_total?.toLocaleString() ?? "—"}</td>
                  <td
                    className={cx(TD_CLASS, "text-right tabular-nums", i.errors_5xx ? "text-red-300" : "text-zinc-600")}
                  >
                    {i.errors_5xx?.toLocaleString() ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {samples && !noInstance && (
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

      <Section
        title="server settings"
        right={
          <Link href="/admin/settings" className={MUTED_LINK_CLASS}>
            Change in Settings
          </Link>
        }
      >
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

/** The 15 busiest routes over every instance, with 5xx count and mean duration from the histogram. */
function topPaths(samples: Sample[]): PathStats[] {
  const stats = new Map<string, PathStats & { seconds: number; timed: number }>();
  for (const s of samples) {
    const key = `${s.labels.method} ${s.labels.path}`;
    const entry = stats.get(key) ?? {
      method: s.labels.method ?? "",
      path: s.labels.path ?? "",
      count: 0,
      errors: 0,
      avgMs: null,
      seconds: 0,
      timed: 0,
    };
    if (s.name === "voltius_http_requests_total") {
      entry.count += s.value;
      if (s.labels.status?.startsWith("5")) entry.errors += s.value;
    } else if (s.name === "voltius_http_request_duration_seconds_sum") {
      entry.seconds += s.value;
    } else if (s.name === "voltius_http_request_duration_seconds_count") {
      entry.timed += s.value;
    } else {
      continue;
    }
    stats.set(key, entry);
  }
  return [...stats.values()]
    .filter((e) => e.count > 0)
    .map(({ seconds, timed, ...e }) => ({ ...e, avgMs: timed > 0 ? (seconds / timed) * 1000 : null }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);
}
