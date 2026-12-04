import { adminFetch } from "@/app/lib/admin-api";
import Link from "next/link";
import { formatDateTime } from "@/app/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  LINK_CLASS,
  Page,
  PageHeader,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
} from "@/app/components/ui";

interface AuditEntry {
  id: string;
  admin_email: string;
  target_id: string | null;
  action: string;
  detail: unknown;
  created_at: string;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ target_id?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams({ limit: sp.limit ?? "200" });
  if (sp.target_id) qs.set("target_id", sp.target_id);

  let entries: AuditEntry[] = [];
  try {
    const res = await adminFetch(`/v1/admin/audit-log?${qs}`);
    if (res.ok) entries = await res.json();
  } catch {
    // silent
  }

  return (
    <Page>
      <PageHeader
        eyebrow="audit log"
        title="Admin actions"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {entries.length} entries, newest first
            {sp.target_id && (
              <>
                <Badge tone="cyan">user {sp.target_id.slice(0, 8)}…</Badge>
                <Link href="/admin/audit" className="text-zinc-500 hover:text-white transition-colors">
                  clear filter
                </Link>
              </>
            )}
          </span>
        }
      />

      <Card className="overflow-x-auto">
        {entries.length === 0 ? (
          <EmptyState>No audit entries.</EmptyState>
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
              {entries.map((e) => (
                <tr key={e.id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} text-zinc-500 text-xs whitespace-nowrap`}>
                    {formatDateTime(e.created_at)}
                  </td>
                  <td className={`${TD_CLASS} text-zinc-400 text-xs`}>{e.admin_email}</td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-200`}>{e.action}</td>
                  <td className={TD_CLASS}>
                    {e.target_id ? (
                      <Link
                        href={`/admin/users/${e.target_id}`}
                        className={`${LINK_CLASS} font-mono text-xs`}
                      >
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
    </Page>
  );
}
