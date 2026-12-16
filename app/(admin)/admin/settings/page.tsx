import { adminGet, adminSessionEmail } from "@/app/lib/admin-api";
import type { SettingsResponse } from "@/app/lib/admin-client";
import { FetchProblem, Notice, Page, PageHeader, Section } from "@/app/components/ui";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

const EMAIL_SECTIONS = [
  { title: "SMTP", keys: ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURITY", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM", "SMTP_TIMEOUT_SECS"] },
  { title: "Resend", keys: ["RESEND_API_KEY", "RESEND_FROM"] },
];

export default async function SettingsPage() {
  const result = await adminGet<SettingsResponse>("/v1/admin/settings");
  const header = (
    <PageHeader
      eyebrow="Server"
      title="Settings"
      description="Change these without a restart. A value set in the server's environment always wins and shows here read-only."
    />
  );
  if (!("data" in result)) {
    return (
      <Page width="max-w-3xl">
        {header}
        <FetchProblem
          result={result}
          what="Settings"
          missing="This server is too old to change settings from the dashboard. Set them in its environment instead."
        />
      </Page>
    );
  }

  const { settings, secrets_available } = result.data;
  const features = settings.filter((s) => s.group === "features");
  const email = settings.filter((s) => s.group === "email");
  const rateLimits = settings.filter((s) => s.group === "rate_limits");
  const adminEmail = await adminSessionEmail();

  return (
    <Page width="max-w-3xl">
      {header}
      {!secrets_available && (
        <Notice tone="warning" title="Passwords and API keys can't be saved here">
          The server has no TOTP_ENC_KEY, which it needs to store them encrypted. Everything else works.
        </Notice>
      )}
      <Section title="Features">
        <SettingsForm settings={features} secretsAvailable={secrets_available} />
      </Section>
      <Section title="Email">
        <SettingsForm
          settings={email}
          secretsAvailable={secrets_available}
          sections={EMAIL_SECTIONS}
          note={
            <>
              Saving first sends a test email to {adminEmail ? <span className="font-mono">{adminEmail}</span> : "you"}. Nothing is
              saved unless it goes out.
            </>
          }
        />
      </Section>
      {rateLimits.length > 0 && (
        <Section title="Rate limits">
          <SettingsForm
            settings={rateLimits}
            secretsAvailable={secrets_available}
            note="A changed limit applies from the next request on every server instance."
          />
        </Section>
      )}
    </Page>
  );
}
