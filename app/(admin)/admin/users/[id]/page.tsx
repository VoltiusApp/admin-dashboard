import { adminFetch, adminGet } from "@/app/lib/admin-api";
import type { UserTeam } from "../../teams/teams-data";
import { getMeta } from "@/app/lib/get-meta";
import Link from "next/link";
import {
  patchUserAction,
  banUserAction,
  unbanUserAction,
  setTrialAction,
  clearTrialAction,
  setFlagAction,
  setEmailVerifiedAction,
} from "./actions";
import { SeatField } from "./SeatField";
import { DangerZone } from "./DangerZone";
import { HandleForm } from "./HandleForm";
import { TwoFactorSection } from "./TwoFactorSection";
import { SecurityDetails, type UserSecurity } from "./SecurityDetails";
import { ResendVerificationButton } from "@/app/components/ResendVerificationButton";
import { SessionsSection, type LoginSession } from "./SessionsSection";
import { CopyButton } from "../../../CopyButton";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { formatBytes, formatDate, formatDateTime } from "@/app/lib/format";
import {
  Badge,
  buttonClass,
  CAPTION_CLASS,
  CHECKBOX_CLASS,
  CHECKBOX_WARN_CLASS,
  cx,
  EmptyState,
  Field,
  INPUT_CLASS,
  LINK_CLASS,
  MUTED_LINK_CLASS,
  Page,
  PageHeader,
  Row,
  Section,
  StaffBadge,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TierBadge,
  TierChange,
  TR_CLASS,
} from "@/app/components/ui";

interface UserDetail {
  id: string;
  email: string;
  handle: string;
  account_id: string;
  subscription_tier: string;
  trial_ends_at: string | null;
  trial_used: boolean;
  is_banned: boolean;
  is_admin: boolean;
  ban_reason: string | null;
  banned_at: string | null;
  admin_notes: string | null;
  discount_pct: number | null;
  billing_customer_id: string | null;
  billing_subscription_id: string | null;
  billing_provider: string | null;
  billing_scheduled_tier?: string | null;
  billing_scheduled_at?: string | null;
  stripe_dashboard_url: string | null;
  admin_override: boolean;
  created_at: string;
  seat_count: number | null;
  last_seen_on: string | null;
  deleted_at: string | null;
  deletion_reason: string | null;
  deleted_by: string | null;
  pro_trial_available?: boolean;
  teams_trial_available?: boolean;
  // Optional: servers older than the email-verification admin patch omit them.
  email_verified?: boolean;
  email_verified_at?: string | null;
  email_undeliverable_at?: string | null;
  // Absent from servers that predate two-factor sign-in.
  two_factor_enabled?: boolean;
}

interface Device {
  device_id: string;
  size_bytes: number;
  updated_at: string;
  metadata: unknown;
}

interface Flag {
  flag: string;
  enabled: boolean;
  set_by: string;
  set_at: string;
}

interface ChurnEvent {
  id: string;
  from_tier: string;
  to_tier: string;
  reason: string | null;
  created_at: string;
}

interface AuditEntry {
  id: string;
  admin_email: string;
  action: string;
  detail: unknown;
  created_at: string;
}

// Flags the dashboard always offers. The server stores any flag name, but no
// server code reads user_feature_flags yet, so none of them has an effect.
const KNOWN_FLAGS = ["unlimited_devices", "skip_rate_limit"];

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const meta = await getMeta();
  const selfHosted = meta.self_hosted;

  const [userRes, devicesRes, flagsRes, churnRes, auditRes, teamsResult, sessionsResult, securityResult] = await Promise.all(
    [
      adminFetch(`/v1/admin/users/${id}`),
      adminFetch(`/v1/admin/users/${id}/devices`),
      adminFetch(`/v1/admin/users/${id}/flags`),
      adminFetch(`/v1/admin/users/${id}/churn`),
      adminFetch(`/v1/admin/audit-log?target_id=${id}&limit=50`),
      adminGet<UserTeam[]>(`/v1/admin/users/${id}/teams`),
      adminGet<{ sessions: LoginSession[] }>(`/v1/admin/users/${id}/sessions`),
      adminGet<UserSecurity>(`/v1/admin/users/${id}/security`),
    ]
  );

  if (!userRes.ok) {
    return (
      <Page>
        <BackLink />
        <EmptyState>User not found, or the server could not be reached.</EmptyState>
      </Page>
    );
  }

  const user: UserDetail = await userRes.json();
  const devices: Device[] = devicesRes.ok ? await devicesRes.json() : [];
  const flags: Flag[] = flagsRes.ok ? await flagsRes.json() : [];
  const churn: ChurnEvent[] = churnRes.ok ? await churnRes.json() : [];
  const audit: AuditEntry[] = auditRes.ok ? await auditRes.json() : [];

  const flagMap = Object.fromEntries(flags.map((f) => [f.flag, f]));
  // Known flags first, then anything else stored for this user (set through the API directly).
  const flagNames = [...KNOWN_FLAGS, ...flags.map((f) => f.flag).filter((f) => !KNOWN_FLAGS.includes(f))];
  const totalBlob = devices.reduce((s, d) => s + d.size_bytes, 0);

  const patchUser = patchUserAction.bind(null, id);
  const banUser = banUserAction.bind(null, id);
  const unbanUser = unbanUserAction.bind(null, id);

  return (
    <Page width="max-w-5xl">
      <div className="space-y-4">
        <BackLink />
        <PageHeader
          eyebrow="account"
          title={user.email}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <TierBadge tier={user.subscription_tier} />
              {user.deleted_at && <Badge tone="red">deleted</Badge>}
              {user.is_banned && <Badge tone="red">banned</Badge>}
              {user.is_admin && <StaffBadge />}
              <span className="font-mono text-xs text-zinc-500">@{user.handle}</span>
            </span>
          }
        />
      </div>

      <Section title="identity">
        <div className="divide-y divide-line">
          <Row label="User ID">
            <Mono value={user.id} copyLabel="user id" />
          </Row>
          <Row label="Account ID">
            <Mono value={user.account_id} copyLabel="account id" />
          </Row>
          <Row label="Handle">
            <div className="space-y-3">
              <Mono value={`@${user.handle}`} copy={user.handle} copyLabel="handle" />
              <HandleForm userId={user.id} handle={user.handle} />
            </div>
          </Row>
          <Row
            label="Email"
            actions={
              user.email_verified !== undefined && (
                <>
                  {/* Hidden only when the server says it sends no mail; older servers omit the field. */}
                  {!user.email_verified && meta.email_delivery !== false && (
                    <ResendVerificationButton userId={user.id} email={user.email} />
                  )}
                  <form
                    action={async () => {
                      "use server";
                      await setEmailVerifiedAction(id, !user.email_verified);
                    }}
                  >
                    <button
                      type="submit"
                      className={buttonClass(user.email_verified ? "secondary" : "success", "sm")}
                    >
                      {user.email_verified ? "Mark as unverified" : "Mark as verified"}
                    </button>
                  </form>
                </>
              )
            }
          >
            <span className="flex flex-wrap items-center gap-2">
              {user.email}
              {user.email_verified !== undefined &&
                (user.email_verified ? (
                  <Badge tone="emerald">
                    verified
                    {user.email_verified_at && <span className="opacity-70">{formatDate(user.email_verified_at)}</span>}
                  </Badge>
                ) : (
                  <Badge>not verified</Badge>
                ))}
              {!user.email_verified && user.email_undeliverable_at && (
                <Badge tone="red" title={`Bounced ${formatDateTime(user.email_undeliverable_at)}`}>
                  undeliverable
                </Badge>
              )}
            </span>
          </Row>
          <Row label="Created">{formatDateTime(user.created_at)}</Row>
          {/* A calendar date, not an instant — shown as-is rather than through
              formatDateTime(), which would render a misleading local midnight. */}
          <Row label="Last seen">
            {user.last_seen_on ?? <span className="text-zinc-500">not seen since tracking shipped</span>}
          </Row>
        </div>
      </Section>

      <Section title="subscription">
        <form action={patchUser} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Tier" htmlFor="tier">
              {/* React resets the form after the action and never updates a select's defaultValue; the key remounts it. */}
              <select
                id="tier"
                key={user.subscription_tier}
                name="tier"
                defaultValue={user.subscription_tier}
                className={INPUT_CLASS}
              >
                <option value="free">free</option>
                <option value="pro">pro</option>
                <option value="teams">teams</option>
                <option value="business">business</option>
              </select>
            </Field>
            <Field label="Discount %" htmlFor="discount_pct">
              <input
                id="discount_pct"
                name="discount_pct"
                type="number"
                min={1}
                max={100}
                defaultValue={user.discount_pct ?? ""}
                placeholder="—"
                className={INPUT_CLASS}
              />
            </Field>
            <SeatField
              seatCount={user.seat_count}
              unlimited={
                (user.subscription_tier === "teams" || user.subscription_tier === "business") &&
                user.seat_count === null
              }
            />
          </div>

          {user.billing_customer_id && (
            <p className="text-sm flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <span className="text-zinc-500 mr-2">Billing customer</span>
                {user.stripe_dashboard_url ? (
                  <a
                    href={user.stripe_dashboard_url}
                    target="_blank"
                    rel="noreferrer"
                    className={`${LINK_CLASS} font-mono text-xs inline-flex items-center gap-1`}
                  >
                    {user.billing_customer_id}
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : (
                  <span className="font-mono text-xs">{user.billing_customer_id}</span>
                )}
              </span>
              {user.billing_provider && (
                <span>
                  <span className="text-zinc-500 mr-2">Provider</span>
                  {user.billing_provider}
                </span>
              )}
              {user.billing_scheduled_tier && user.billing_scheduled_at && (
                <span>
                  <span className="text-zinc-500 mr-2">Scheduled</span>
                  {user.billing_scheduled_tier} on {formatDate(user.billing_scheduled_at)}
                </span>
              )}
            </p>
          )}

          <Field label="Internal notes" htmlFor="admin_notes" hint="Only admins see these.">
            <textarea
              id="admin_notes"
              name="admin_notes"
              defaultValue={user.admin_notes ?? ""}
              rows={3}
              className={cx(INPUT_CLASS, "resize-y")}
            />
          </Field>

          <div className="space-y-2.5">
            {!selfHosted && user.pro_trial_available !== undefined && (
              <>
                <input type="hidden" name="trial_offers_present" value="true" />
                <Check name="pro_trial_available" defaultChecked={user.pro_trial_available}>
                  Pro trial offer available
                </Check>
                <Check name="teams_trial_available" defaultChecked={user.teams_trial_available}>
                  Teams trial offer available
                </Check>
              </>
            )}
            <input type="hidden" name="staff_present" value="true" />
            <Check name="is_admin" defaultChecked={user.is_admin}>
              Staff account: left out of the promo funnel figures. Grants no rights.
            </Check>
            <Check name="admin_override" value="true" defaultChecked={user.admin_override} warn>
              Admin override: billing webhooks can&apos;t change this tier
            </Check>
          </div>

          <button type="submit" className={buttonClass("primary")}>
            Save changes
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm">
            <p className={`${CAPTION_CLASS} mb-1`}>Trial</p>
            <p className="text-zinc-300 flex flex-wrap items-center gap-2">
              {user.trial_ends_at ? `ends ${formatDate(user.trial_ends_at)}` : <span className="text-zinc-500">no trial set</span>}
              <span className="text-zinc-600">·</span>
              <span className={user.trial_used ? "text-zinc-400" : "text-emerald-300"}>
                {user.trial_used ? "trial used" : "trial unused"}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <form
              action={async (fd: FormData) => {
                "use server";
                const days = parseInt(fd.get("days") as string, 10);
                if (days > 0) await setTrialAction(id, days);
              }}
              className="flex gap-2 items-center"
            >
              <input
                name="days"
                type="number"
                min={1}
                max={3650}
                placeholder="days"
                aria-label="Trial length in days from now"
                className={cx(INPUT_CLASS, "w-24")}
              />
              <button type="submit" className={buttonClass("secondary")}>
                Set trial
              </button>
            </form>
            {user.trial_ends_at && (
              <form
                action={async () => {
                  "use server";
                  await clearTrialAction(id);
                }}
              >
                <button type="submit" className={buttonClass("danger")}>
                  Clear
                </button>
              </form>
            )}
          </div>
        </div>
      </Section>

      {/* Hidden on servers without the team endpoints (404). */}
      {!("missing" in teamsResult) && (
        <Section title="teams" flush>
          {"error" in teamsResult ? (
            <EmptyState>Teams could not be loaded ({teamsResult.error}).</EmptyState>
          ) : teamsResult.data.length === 0 ? (
            <EmptyState>Not in any team.</EmptyState>
          ) : (
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Team</th>
                  <th className={TH_CLASS}>Roles</th>
                  {!selfHosted && <th className={TH_CLASS}>Plan</th>}
                  <th className={TH_CLASS}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {teamsResult.data.map((t) => (
                  <tr key={t.team_id} className={TR_CLASS}>
                    <td className={TD_CLASS}>
                      <Link href={`/admin/teams/${t.team_id}`} className={LINK_CLASS}>
                        {t.name}
                      </Link>
                      {t.is_billing_owner && <span className="ml-1.5"><Badge tone="emerald">billing</Badge></span>}
                    </td>
                    <td className={TD_CLASS}>
                      <span className="flex flex-wrap gap-1.5">
                        {t.roles.length === 0 ? (
                          <span className="text-zinc-600">none</span>
                        ) : (
                          t.roles.map((r) => (
                            <Badge key={r} tone={r === "owner" ? "amber" : "neutral"}>
                              {r}
                            </Badge>
                          ))
                        )}
                      </span>
                    </td>
                    {!selfHosted && (
                      <td className={TD_CLASS}>
                        <TierBadge tier={t.seat_plan} />
                      </td>
                    )}
                    <td className={`${TD_CLASS} text-zinc-500 whitespace-nowrap`}>{formatDate(t.joined_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      )}

      <Section title="ban" tone={user.is_banned ? "danger" : "default"}>
        {user.is_banned ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm">
              <p className="text-red-200">{user.ban_reason ?? "no reason given"}</p>
              {user.banned_at && <p className="text-xs text-zinc-500 mt-1">{formatDateTime(user.banned_at)}</p>}
            </div>
            <form
              action={async () => {
                "use server";
                await unbanUser();
              }}
            >
              <button type="submit" className={buttonClass("success")}>
                Unban
              </button>
            </form>
          </div>
        ) : (
          <form action={banUser} className="flex flex-col sm:flex-row gap-2">
            <input
              name="reason"
              placeholder="Ban reason"
              aria-label="Ban reason"
              required
              className={cx(INPUT_CLASS, "sm:max-w-sm")}
            />
            <button type="submit" className={buttonClass("danger")}>
              Ban
            </button>
          </form>
        )}
      </Section>

      {/* Hidden on servers without the admin session endpoints (404). */}
      {!("missing" in sessionsResult) && (
        <Section title="signed-in devices" flush>
          {"error" in sessionsResult ? (
            <EmptyState>Sessions could not be loaded ({sessionsResult.error}).</EmptyState>
          ) : (
            <SessionsSection userId={user.id} sessions={sessionsResult.data.sessions} />
          )}
        </Section>
      )}

      {user.two_factor_enabled !== undefined && (
        <Section title="two-factor authentication">
          <TwoFactorSection userId={user.id} enabled={user.two_factor_enabled} />
          {/* Only with two-factor on: turning it off clears every factor. Left out on servers
              without the endpoint (404); a failure says so, since an admin may be about to clear it. */}
          {user.two_factor_enabled &&
            ("data" in securityResult ? (
              <SecurityDetails security={securityResult.data} />
            ) : (
              "error" in securityResult && (
                <p className="mt-4 text-xs text-red-300">
                  The second-factor details could not be loaded ({securityResult.error}).
                </p>
              )
            ))}
        </Section>
      )}

      <Section
        title="feature flags"
        right={
          <Badge tone="amber" title="The server stores these flags but does not read them">
            not enforced
          </Badge>
        }
      >
        {!flagsRes.ok ? (
          <EmptyState>Flags could not be loaded from this server ({flagsRes.status}).</EmptyState>
        ) : (
        <>
        <p className="text-sm text-zinc-500 mb-4">
          The server stores these flags but no server code reads them yet, so switching one
          changes nothing for this user. The switches only record a value.
        </p>
        <div className="divide-y divide-line">
          {flagNames.map((flag) => {
            const current = flagMap[flag];
            const enabled = current?.enabled ?? false;
            return (
              <Row
                key={flag}
                label={flag.replaceAll("_", " ")}
                actions={
                  <form
                    action={async () => {
                      "use server";
                      await setFlagAction(id, flag, !enabled);
                    }}
                  >
                    <button
                      type="submit"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={flag}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
                        enabled ? "bg-cyan-500 border-cyan-400" : "bg-raised border-line-strong"
                      }`}
                    >
                      <span
                        className={cx(
                          "inline-block size-4 rounded-full transition-transform",
                          enabled ? "translate-x-6 bg-white" : "translate-x-1 bg-zinc-400"
                        )}
                      />
                    </button>
                  </form>
                }
              >
                <span className="font-mono text-xs text-zinc-400">
                  {flag}
                  {current && (
                    <span className="text-zinc-600 ml-2">
                      {current.enabled ? "on" : "off"} since {formatDate(current.set_at)} by {current.set_by}
                    </span>
                  )}
                </span>
              </Row>
            );
          })}
        </div>
        </>
        )}
      </Section>

      <Section
        title="sync blobs"
        flush
        right={
          <span className="text-xs text-zinc-500 tabular-nums">
            {formatBytes(totalBlob)} across {devices.length} device{devices.length === 1 ? "" : "s"}
          </span>
        }
      >
        {devices.length === 0 ? (
          <EmptyState>No devices.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Device ID</th>
                <th className={TH_CLASS}>Size</th>
                <th className={TH_CLASS}>Last sync</th>
                <th className={TH_CLASS}>Metadata</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.device_id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-300`}>{d.device_id}</td>
                  <td className={`${TD_CLASS} text-zinc-400 tabular-nums`}>{formatBytes(d.size_bytes)}</td>
                  <td className={`${TD_CLASS} text-zinc-500`}>{formatDateTime(d.updated_at)}</td>
                  <td className={`${TD_CLASS} text-zinc-500 max-w-xs break-all`}>
                    <details>
                      <summary className="cursor-pointer text-xs hover:text-zinc-300">expand</summary>
                      <pre className="mt-2 text-xs text-zinc-500 whitespace-pre-wrap font-mono">
                        {JSON.stringify(d.metadata, null, 2)}
                      </pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="churn history" flush>
        {churn.length === 0 ? (
          <EmptyState>No churn events.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Change</th>
                <th className={TH_CLASS}>Reason</th>
                <th className={TH_CLASS}>Date</th>
              </tr>
            </thead>
            <tbody>
              {churn.map((c) => (
                <tr key={c.id} className={TR_CLASS}>
                  <td className={TD_CLASS}>
                    <TierChange from={c.from_tier} to={c.to_tier} />
                  </td>
                  <td className={`${TD_CLASS} text-zinc-400`}>{c.reason ?? "—"}</td>
                  <td className={`${TD_CLASS} text-zinc-500 whitespace-nowrap`}>{formatDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="danger zone" tone="danger">
        <DangerZone
          userId={user.id}
          email={user.email}
          deletedAt={user.deleted_at}
          deletionReason={user.deletion_reason}
          deletedBy={user.deleted_by}
        />
      </Section>

      <Section
        title="audit log"
        flush
        right={
          <Link href={`/admin/audit?target_id=${user.id}`} className={MUTED_LINK_CLASS}>
            Open full log →
          </Link>
        }
      >
        {audit.length === 0 ? (
          <EmptyState>No audit entries.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Action</th>
                <th className={TH_CLASS}>Detail</th>
                <th className={TH_CLASS}>Admin</th>
                <th className={TH_CLASS}>Date</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-200`}>{a.action}</td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-500 max-w-xs break-all`}>
                    {JSON.stringify(a.detail)}
                  </td>
                  <td className={`${TD_CLASS} text-zinc-500 text-xs`}>{a.admin_email}</td>
                  <td className={`${TD_CLASS} text-zinc-500 text-xs whitespace-nowrap`}>{formatDateTime(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </Page>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/users"
      className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-white transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Users
    </Link>
  );
}

function Mono({
  value,
  copy,
  copyLabel,
}: {
  value: string;
  /** Exact text to copy, when it differs from the displayed value. */
  copy?: string;
  copyLabel: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300 break-all">
      {value}
      <CopyButton value={copy ?? value} label={copyLabel} />
    </span>
  );
}

function Check({
  name,
  value,
  defaultChecked,
  warn,
  children,
}: {
  name: string;
  value?: string;
  defaultChecked?: boolean;
  warn?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-2.5 text-sm select-none cursor-pointer">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        className={warn ? CHECKBOX_WARN_CLASS : CHECKBOX_CLASS}
      />
      <span className={warn ? "text-amber-200" : "text-zinc-300"}>{children}</span>
    </label>
  );
}
