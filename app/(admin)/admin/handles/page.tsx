import { adminFetch } from "@/app/lib/admin-api";
import Link from "next/link";
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  Page,
  PageHeader,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
} from "@/app/components/ui";
import { ApplyButton } from "./ApplyButton";

interface DeriveRow {
  user_id: string;
  email: string;
  old: string;
  new: string | null;
  reason: "ok" | "conflict" | "reserved" | "invalid" | "already" | "unverified";
}

const REASON: Record<DeriveRow["reason"], string> = {
  ok: "will change",
  conflict: "taken, set by hand",
  reserved: "reserved name, set by hand",
  invalid: "not a valid handle, set by hand",
  unverified: "email not verified, renamed once verified",
  already: "matches",
};

export default async function HandlesPage() {
  const res = await adminFetch(`/v1/admin/handles/derive`, {
    method: "POST",
    body: JSON.stringify({ dry_run: true }),
  });
  if (res.status === 409) {
    return (
      <Page width="max-w-3xl">
        <Notice tone="info" title="Handles from email are off">
          Set <code className="font-mono">HANDLES_FROM_EMAIL=true</code> on the server to derive
          handles from email addresses.
        </Notice>
      </Page>
    );
  }
  if (!res.ok) {
    return (
      <Page width="max-w-3xl">
        <Notice tone="error">Failed to load ({res.status}).</Notice>
      </Page>
    );
  }
  const rows: DeriveRow[] = await res.json();
  const pending = rows.filter((r) => r.reason !== "already");
  const changes = rows.filter((r) => r.reason === "ok").length;

  return (
    <Page width="max-w-5xl">
      <PageHeader
        eyebrow="handles"
        title="Handles from email"
        description={
          <>
            {changes === 0
              ? "Nothing to change."
              : `${changes} of ${pending.length} listed accounts will change.`}{" "}
            Each old handle is retired for good. Rows marked &ldquo;set by hand&rdquo; stay as
            they are; fix them from the user&rsquo;s page.
          </>
        }
        actions={<ApplyButton changes={changes} />}
      />

      <Card className="overflow-x-auto">
        {pending.length === 0 ? (
          <EmptyState>Every handle already matches its email.</EmptyState>
        ) : (
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Email</th>
                <th className={TH_CLASS}>Current</th>
                <th className={TH_CLASS}>From email</th>
                <th className={TH_CLASS}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((r) => (
                <tr key={r.user_id} className={TR_CLASS}>
                  <td className={`${TD_CLASS} text-zinc-200`}>{r.email}</td>
                  <td className={`${TD_CLASS} font-mono text-xs text-zinc-500`}>@{r.old}</td>
                  <td className={`${TD_CLASS} font-mono text-xs text-white`}>{r.new ? `@${r.new}` : "—"}</td>
                  <td className={TD_CLASS}>
                    <Link href={`/admin/users/${r.user_id}`}>
                      <Badge tone={r.reason === "ok" ? "emerald" : "amber"}>{REASON[r.reason]}</Badge>
                    </Link>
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
