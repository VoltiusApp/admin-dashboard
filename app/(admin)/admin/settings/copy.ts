// What the settings page says about each setting, and how it explains a refused save.

export interface SettingCopy {
  label: string;
  description: string;
  /** What applies when nothing is set, as the server reads it. */
  fallback: string;
  placeholder?: string;
}

export const SETTING_COPY: Record<string, SettingCopy> = {
  REGISTRATION_ENABLED: {
    label: "Registration",
    description: "Anyone can create an account. Off: accounts only come from team invitations or enrolment tokens.",
    fallback: "on",
  },
  TEAM_INVITES_ENABLED: {
    label: "Team invites",
    description: "Teams can invite members by email or join link. Invitations already sent stay usable when this is off.",
    fallback: "on",
  },
  HANDLES_FROM_EMAIL: {
    label: "Handles from email",
    description: "New accounts take their handle from their verified email address, and users can't change it.",
    fallback: "off",
  },
  EMAIL_PROVIDER: {
    label: "Provider",
    description: "Without one, the server uses Resend when an API key is set, SMTP when a host is set, and sends nothing otherwise.",
    fallback: "picked from the keys below",
  },
  SMTP_HOST: { label: "Host", description: "Your mail server.", fallback: "none", placeholder: "smtp.example.com" },
  SMTP_PORT: {
    label: "Port",
    description: "Default: 587 for STARTTLS, 465 for TLS, 25 for none.",
    fallback: "by security",
    placeholder: "587",
  },
  SMTP_SECURITY: {
    label: "Security",
    description: "STARTTLS upgrades a plain connection, TLS encrypts from the start. None refuses a username and password.",
    fallback: "starttls",
  },
  SMTP_USERNAME: { label: "Username", description: "Leave empty for a relay that needs no login.", fallback: "none" },
  SMTP_PASSWORD: {
    label: "Password",
    description: "Needed again whenever the provider, host, port, security or username changes.",
    fallback: "none",
  },
  SMTP_FROM: { label: "From", description: "", fallback: "none", placeholder: "Voltius <voltius@example.com>" },
  SMTP_TIMEOUT_SECS: { label: "Timeout in seconds", description: "", fallback: "30" },
  RESEND_API_KEY: { label: "API key", description: "", fallback: "none", placeholder: "re_…" },
  RESEND_FROM: { label: "From", description: "", fallback: "Voltius <noreply@voltius.app>" },
  AUTH_RATE_LIMIT: {
    label: "Sign-ins per minute",
    description: "Per IP address, for sign-in, token refresh and challenges. Refresh and passkeys get three times this.",
    fallback: "10",
  },
  REGISTER_RATE_LIMIT: { label: "Registrations per day", description: "Per IP address.", fallback: "20" },
  SYNC_RATE_LIMIT: { label: "API requests per hour", description: "Per signed-in user.", fallback: "10000" },
  INVITE_RATE_LIMIT: { label: "Team invitations per hour", description: "Per user sending them.", fallback: "20" },
  WAITLIST_RATE_LIMIT: { label: "Waitlist sign-ups per hour", description: "Per IP address.", fallback: "10" },
  USER_SEARCH_RATE_LIMIT: { label: "User searches per minute", description: "Per signed-in user.", fallback: "60" },
  STRANGER_KNOCK_RATE_LIMIT: {
    label: "Share invites to strangers per hour",
    description: "Terminal shares sent to people outside the sender's teams.",
    fallback: "20",
  },
};

export function copyFor(key: string): SettingCopy {
  return SETTING_COPY[key] ?? { label: key, description: "", fallback: "none" };
}

/** The spellings the server accepts for a switch, as the form stores them. */
export const FLAG_VALUE: Record<string, "true" | "false"> = {
  true: "true", "1": "true", yes: "true", on: "true",
  false: "false", "0": "false", no: "false", off: "false",
};

const CHOICE_LABEL: Record<string, string> = {
  resend: "Resend",
  smtp: "SMTP",
  disabled: "None, send no email",
  starttls: "STARTTLS",
  tls: "TLS",
  none: "None",
};

export function choiceLabel(value: string): string {
  return CHOICE_LABEL[value.trim().toLowerCase()] ?? value;
}

/** A setting's name where it stands alone, e.g. in an error: "SMTP password", not just "Password". */
function fullName(key: string): string {
  const label = copyFor(key).label;
  if (key.startsWith("SMTP_")) return `SMTP ${label.toLowerCase()}`;
  if (key.startsWith("RESEND_")) return `Resend ${label === "From" ? "from address" : label}`;
  return label;
}

interface RefusalBody {
  error?: string;
  key?: string;
  message?: string;
}

/** A refused save in words. The server's own message is kept where it has one. */
export function describeRefusal(status: number, body: RefusalBody | null): string {
  const name = body?.key ? fullName(body.key) : "This setting";
  if (status === 401) return "Your session has ended. Sign in again to save.";
  const detail = body?.message ? ` ${body.message}` : "";
  switch (body?.error) {
    case "SETTING_FROM_ENV":
      return `${name} is set in the server's environment and can only change there.`;
    case "SETTING_NOT_EDITABLE":
      return `The server does not let the dashboard change ${body.message ?? "this setting"}.`;
    case "SECRETS_UNAVAILABLE":
      return "The server can't store passwords or API keys until TOTP_ENC_KEY is set in its environment.";
    case "INVALID_SETTING":
      return `The server refused the value:${detail || " it does not parse."}`;
    case "ADMIN_EMAIL_REQUIRED":
      return "The test email goes to your sign-in address, and the server could not read it as an email address.";
    case "TEST_EMAIL_FAILED":
      return `The test email to you could not be sent, so nothing was saved.${detail}`;
    case "SMTP_PASSWORD_REQUIRED":
      return body?.message
        ? `${body.message}.`
        : "Enter the SMTP password again: the saved one would now be sent to a different server.";
    case "SETTINGS_CHANGED":
      return "Someone else saved settings in the meantime. Reload the page and try again.";
    default:
      return `Saving failed (${status}).`;
  }
}
