import { adminFetch } from "@/app/lib/admin-api";
import Link from "next/link";
import { formatDateTime } from "@/app/lib/format";
import {
  Badge,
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
  TR_CLASS,
} from "@/app/components/ui";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

interface AuditEntry {
  id: string;
  admin_email: string;
  target_id: string | null;
  action: string;
  detail: unknown;
  created_at: string;
}

interface Facets {
  actions: string[];
  admins: string[];
}

type Params = {
  target_id?: string;
  action?: string;
  admin?: string;
  from?: string;
  to?: string;
  before?: string;
  before_id?: string;
};

/** YYYY-MM-DD from the date inputs, read as whole UTC days (the labels say so). */
function dayBound(day: string | undefined, nextDay = false): string | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const d = new Date(`${day}T00:00:00Z`);
  // Reject 2026-13-01 (invalid) and 2026-02-31 (rolls over into March).
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day) return undefined;
  if (nextDay) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

async function readJson<T>(res: Response | null): Promise<T | null> {
  if (!res?.ok) return null;
  return (res.json() as Promise<T>).catch(() => null);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;

  const action = sp.action?.trim();
  const admin = sp.admin?.trim();
  const qs = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (sp.target_id) qs.set("target_id", sp.target_id);
  if (action) qs.set("action", action);
  if (admin) qs.set("admin_email", admin);
  const from = dayBound(sp.from);
  const to = dayBound(sp.to, true); // the "to" day is included
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  if (sp.before) qs.set("before", sp.before);
  if (sp.before_id) qs.set("before_id", sp.before_id);

  const [entriesRes, facetsRes] = await Promise.all([
    adminFetch(`/v1/admin/audit-log?${qs}`).catch(() => null),
    adminFetch(`/v1/admin/audit-log/facets`).catch(() => null),
  ]);
  const entries = await readJson<AuditEntry[]>(entriesRes);
  const facets = await readJson<Facets>(facetsRes);
  // Only a 404 means a server older than the filters; it would ignore them and the
  // cursor, so the page offers neither. Any other facets failure keeps both.
  const legacy = facetsRes?.status === 404;

  const filtered = Boolean(sp.target_id || action || admin || sp.from || sp.to);
  const rows = entries ?? [];
  const last = rows.at(-1);
  const hasMore = rows.length === PAGE_SIZE && last && !legacy;
  const pageParams = (extra: Record<string, string>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (v && k !== "before" && k !== "before_id") next.set(k, v);
    for (const [k, v] of Object.entries(extra)) next.set(k, v);
    return `/admin/audit?${next}`;
  };

  return (
    <Page>
      <PageHeader
        eyebrow="audit log"
        title="Admin actions"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {rows.length === PAGE_SIZE ? `${PAGE_SIZE}+ entries` : `${rows.length} entries`}, newest first
            {sp.before && <Badge>older page</Badge>}
            {sp.target_id && <Badge tone="cyan">user {sp.target_id.slice(0, 8)}…</Badge>}
          </span>
        }
      />

      {legacy ? (
        <p className="text-sm text-zinc-500">
          This server predates audit filters and paging, so only the newest entries and the user
          filter (from a user&apos;s page) are available.
        </p>
      ) : (
      <form method="GET" className="flex flex-wrap gap-3 items-end">
        {sp.target_id && <input type="hidden" name="target_id" value={sp.target_id} />}
        <Field label="Action" htmlFor="action">
          {facets ? (
            <select id="action" name="action" defaultValue={action ?? ""} className={cx(INPUT_CLASS, "w-48")}>
              <option value="">All actions</option>
              {facets.actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          ) : (
            <input id="action" name="action" defaultValue={action} placeholder="e.g. ban" className={cx(INPUT_CLASS, "w-48")} />
          )}
        </Field>
        <Field label="Admin" htmlFor="admin">
          {facets ? (
            <select id="admin" name="admin" defaultValue={admin ?? ""} className={cx(INPUT_CLASS, "w-56")}>
              <option value="">All admins</option>
              {facets.admins.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          ) : (
            <input id="admin" name="admin" type="email" defaultValue={admin} className={cx(INPUT_CLASS, "w-56")} />
          )}
        </Field>
        <Field label="From (UTC)" htmlFor="from">
          <input id="from" name="from" type="date" defaultValue={sp.from} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <Field label="To (UTC)" htmlFor="to">
          <input id="to" name="to" type="date" defaultValue={sp.to} className={cx(INPUT_CLASS, "w-44")} />
        </Field>
        <button type="submit" className={buttonClass("primary")}>
          Apply
        </button>
        {filtered && (
          <Link href="/admin/audit" className={buttonClass("ghost")}>
            Clear filters
          </Link>
        )}
      </form>
      )}

      <Card className="overflow-x-auto">
        {entries === null ? (
          <EmptyState>
            The audit log could not be loaded{entriesRes ? ` (${entriesRes.status})` : ""}.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState>
            {sp.before
              ? "No older entries."
              : filtered
                ? "No audit entries match these filters."
                : "No audit entries."}
          </EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Date</th>
                <th className={TH_CLASS}>Admin</th>
                <th className={TH_CLASS}>Action</th>
                <th className={TH_CLASS}>Target</th>
                <th className={TH_CLASS}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} text-zinc-500 text-xs whitespace-nowrap`}>
                    {formatDateTime(e.created_at)}
                  </td>
                  <td className={`${TD_CLASS} text-zinc-400 text-xs`}>{e.admin_email}</td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-200`}>{e.action}</td>
                  <td className={TD_CLASS}>
                    {e.target_id ? (
                      <Link href={`/admin/users/${e.target_id}`} className={`${LINK_CLASS} font-mono text-xs`}>
                        {e.target_id.slice(0, 8)}…
                      </Link>
                    ) : (
                      <span className="text-zinc-700">—</span>
                    )}
                  </td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-500 max-w-sm break-all`}>
                    {JSON.stringify(e.detail)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {(hasMore || sp.before) && (
        <div className="flex items-center justify-between gap-3">
          {sp.before ? (
            <Link href={pageParams({})} className={buttonClass("ghost", "sm")}>
              ← Newest
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link
              href={pageParams({ before: last.created_at, before_id: last.id })}
              className={buttonClass("secondary", "sm")}
            >
              Older entries →
            </Link>
          )}
        </div>
      )}
    </Page>
  );
}
