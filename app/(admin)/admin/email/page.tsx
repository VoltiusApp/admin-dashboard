import Link from "next/link";
import { adminGet } from "@/app/lib/admin-api";
import { formatDateTime, relTime } from "@/app/lib/format";
import { ResendVerificationButton } from "@/app/components/ResendVerificationButton";
import {
  Card,
  DATE_TD_CLASS,
  EmptyState,
  FetchProblem,
  Notice,
  Page,
  PageHeader,
  ROW_LINK_CLASS,
  TABLE_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
} from "@/app/components/ui";

export const dynamic = "force-dynamic";

interface UndeliverableUser {
  id: string;
  email: string;
  handle: string;
  created_at: string;
  email_undeliverable_at: string;
}

export default async function EmailPage() {
  const result = await adminGet<{ delivery_configured: boolean; users: UndeliverableUser[]; total: number }>(
    "/v1/admin/email/undeliverable"
  );

  return (
    <Page>
      <PageHeader
        eyebrow="email"
        title="Undeliverable addresses"
        description="Unverified accounts whose verification mail bounced. Until the address works, these people can't verify, start a trial or pick a custom handle."
      />

      {!("data" in result) ? (
        <FetchProblem result={result} what="Undeliverable addresses" missing="This server has no admin email endpoints yet." />
      ) : (
        <>
          {!result.data.delivery_configured && (
            <Notice tone="warning" title="This server sends no email">
              Without EMAIL_PROVIDER, RESEND_API_KEY or SMTP_HOST, nothing can be resent, and new
              accounts are verified without a mail.
            </Notice>
          )}
          {result.data.total > result.data.users.length && (
            <Notice tone="warning">
              Showing the {result.data.users.length} most recent of {result.data.total} bounced addresses.
            </Notice>
          )}
          <Card className="overflow-x-auto">
            {result.data.users.length === 0 ? (
              <EmptyState>No bounced addresses.</EmptyState>
            ) : (
              <table className={TABLE_CLASS}>
                <thead>
                  <tr>
                    <th className={TH_CLASS}>Account</th>
                    <th className={TH_CLASS}>Bounced</th>
                    <th className={TH_CLASS}>Signed up</th>
                    <th className={TH_CLASS}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.users.map((u) => (
                    <tr key={u.id} className={TR_CLASS}>
                      <td className={TD_CLASS}>
                        <Link href={`/admin/users/${u.id}`} className={ROW_LINK_CLASS}>
                          {u.email}
                        </Link>
                        <span className="block font-mono text-xs text-zinc-500">@{u.handle}</span>
                      </td>
                      <td className={DATE_TD_CLASS} title={formatDateTime(u.email_undeliverable_at)}>
                        {relTime(u.email_undeliverable_at, { ago: true })}
                      </td>
                      <td className={DATE_TD_CLASS}>{formatDateTime(u.created_at)}</td>
                      <td className={`${TD_CLASS} text-right`}>
                        {result.data.delivery_configured && (
                          <ResendVerificationButton userId={u.id} email={u.email} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <p className="text-xs text-zinc-600">
            Resending clears the bounce mark and sends a new link. If the address is simply wrong,
            change it on the user&apos;s page instead.
          </p>
        </>
      )}
    </Page>
  );
}
