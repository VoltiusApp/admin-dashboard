// Building blocks for every admin page, styled after the Voltius web portal:
// rounded-2xl cards on #111118, hairline #1e1e2e borders, cyan as the one
// accent, "— label" eyebrows in mono. No hooks here, so server and client
// components can both use them.

import type { ElementType, ReactNode } from "react";
import { twMerge } from "tailwind-merge";

/** Joins class lists so that a later class wins over an earlier one that sets the same property. */
export const cx = twMerge;

// ─── Class recipes ──────────────────────────────────────────────────────────

const BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";

const BTN_SIZE = {
  sm: "px-2.5 py-1 text-xs",
  md: "px-4 py-2 text-sm",
} as const;

const BTN_VARIANT = {
  primary:
    "bg-cyan-500 hover:bg-cyan-400 text-black hover:shadow-[0_0_24px_rgba(6,182,212,0.4)] disabled:hover:shadow-none",
  secondary:
    "border border-line hover:border-zinc-600 text-zinc-400 hover:text-white disabled:hover:border-line disabled:hover:text-zinc-400",
  danger:
    "border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 hover:text-red-200",
  success:
    "border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 hover:text-emerald-200",
  ghost: "text-zinc-500 hover:text-white",
} as const;

export type ButtonVariant = keyof typeof BTN_VARIANT;

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: keyof typeof BTN_SIZE = "md",
  extra = ""
): string {
  return twMerge(BTN_BASE, BTN_SIZE[size], BTN_VARIANT[variant], extra);
}

export const INPUT_CLASS =
  "w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-line text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 disabled:opacity-50 transition-colors";

export const INPUT_DANGER_CLASS =
  "w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-red-500/30 text-sm text-red-100 placeholder:text-zinc-600 focus:outline-none focus:border-red-400/60 focus:ring-1 focus:ring-red-500/20 transition-colors";

export const LABEL_CLASS = "block text-sm text-zinc-300 mb-1.5";

export const CHECKBOX_CLASS = "size-4 rounded accent-cyan-500";
export const CHECKBOX_WARN_CLASS = "size-4 rounded accent-amber-400";

export const LINK_CLASS = "text-cyan-400 hover:text-cyan-300 transition-colors";

/** Quiet grey link for "See all", "Audit log" and similar side links. */
export const MUTED_LINK_CLASS = "text-xs text-zinc-500 hover:text-white transition-colors";

/** Small uppercase field label, as on the portal's account rows. */
export const CAPTION_CLASS = "text-xs text-zinc-500 uppercase tracking-widest";

export const TABLE_CLASS = "w-full text-sm";
export const TH_CLASS =
  "px-4 py-2.5 text-left text-xs font-medium text-zinc-500 uppercase tracking-widest whitespace-nowrap";
export const TD_CLASS = "px-4 py-2.5 align-top";
export const TR_CLASS = "border-t border-line hover:bg-raised/60 transition-colors";
/** A date or time cell. */
export const DATE_TD_CLASS = `${TD_CLASS} text-zinc-500 whitespace-nowrap`;
/** A plain link inside a table row, e.g. an email that opens the user. */
export const ROW_LINK_CLASS = "text-zinc-200 hover:text-white transition-colors";

// ─── Layout ─────────────────────────────────────────────────────────────────

/** The mono cyan "— label" the portal puts above each card group. */
export function Eyebrow({
  children,
  className = "",
  as: Tag = "p",
}: {
  children: ReactNode;
  className?: string;
  /** Sections render it as h2 so screen readers can jump between them. */
  as?: ElementType;
}) {
  return <Tag className={cx("font-mono text-xs font-normal text-cyan-400", className)}>— {children}</Tag>;
}

export function Page({
  children,
  width = "max-w-6xl",
}: {
  children: ReactNode;
  width?: string;
}) {
  return <div className={`${width} mx-auto px-6 py-10 space-y-10`}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
        <h1 className="text-2xl font-semibold text-white tracking-tight truncate">{title}</h1>
        {description && <p className="text-sm text-zinc-500 mt-1.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export function Card({
  children,
  className = "",
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "danger";
}) {
  const border = tone === "danger" ? "border-red-500/25" : "border-line";
  return (
    <div className={cx("rounded-2xl border bg-surface", border, className)}>{children}</div>
  );
}

/** An eyebrow, optional controls on the right, and a card holding the content. */
export function Section({
  title,
  right,
  children,
  tone = "default",
  flush = false,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  tone?: "default" | "danger";
  /** Drop the card padding, for tables and divided lists that run edge to edge. */
  flush?: boolean;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-3 min-h-5">
        <Eyebrow as="h2" className={tone === "danger" ? "text-red-400" : ""}>{title}</Eyebrow>
        {right}
      </div>
      <Card tone={tone} className={flush ? "overflow-x-auto" : "p-5"}>
        {children}
      </Card>
    </section>
  );
}

/** One labelled row inside a card; stacks on narrow screens like the portal. */
export function Row({
  label,
  children,
  actions,
}: {
  label: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className={`${CAPTION_CLASS} mb-1 break-all`}>{label}</p>
        <div className="text-sm text-white break-words">{children}</div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={LABEL_CLASS}>
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-600 mt-1.5">{hint}</p>}
    </div>
  );
}

// ─── Status ─────────────────────────────────────────────────────────────────

export type Tone = "neutral" | "cyan" | "emerald" | "amber" | "red" | "violet" | "sky";

const BADGE_TONE: Record<Tone, string> = {
  neutral: "border-zinc-700 text-zinc-400",
  cyan: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  amber: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  red: "border-red-500/30 bg-red-500/10 text-red-300",
  violet: "border-violet-400/30 bg-violet-400/10 text-violet-200",
  sky: "border-sky-400/30 bg-sky-400/10 text-sky-200",
};

export function Badge({
  tone = "neutral",
  children,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 font-mono text-[11px] leading-none px-2 py-1 rounded-full border whitespace-nowrap ${BADGE_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export const TIER_TONE: Record<string, Tone> = {
  free: "neutral",
  pro: "cyan",
  pro_trial: "amber",
  teams: "violet",
  teams_trial: "amber",
  business: "emerald",
};

/** Hex values for the same tiers, for charts. */
export const TIER_HEX: Record<string, string> = {
  free: "#52525b",
  pro: "#06b6d4",
  pro_trial: "#fbbf24",
  teams: "#a78bfa",
  teams_trial: "#ddd6fe",
  business: "#34d399",
};

/**
 * users.is_admin. It grants no rights: the admin API is gated by ADMIN_SECRET.
 * It only keeps the account out of the overview's promo funnel figures.
 */
export function StaffBadge() {
  return (
    <Badge tone="amber" title="Staff account: left out of the promo funnel figures and of bulk bans">
      staff
    </Badge>
  );
}

export function TierBadge({ tier }: { tier: string }) {
  return <Badge tone={TIER_TONE[tier] ?? "neutral"}>{tier}</Badge>;
}

const NOTICE_TONE = {
  info: "border-cyan-500/25 bg-cyan-500/5 text-cyan-100",
  success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-100",
  warning: "border-amber-400/30 bg-amber-400/10 text-amber-100",
  error: "border-red-500/30 bg-red-500/10 text-red-200",
} as const;

export function Notice({
  tone = "info",
  title,
  children,
  actions,
}: {
  tone?: keyof typeof NOTICE_TONE;
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${NOTICE_TONE[tone]}`}
    >
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="opacity-90 break-words">{children}</div>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-sm text-zinc-600 py-6 text-center">{children}</p>;
}

/** Keyboard hint, e.g. <Kbd>⌘K</Kbd>. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="font-mono text-[10px] text-zinc-500 border border-line rounded-md px-1.5 py-0.5">
      {children}
    </kbd>
  );
}

// ─── Figures ────────────────────────────────────────────────────────────────

const STAT_TONE: Record<Tone, string> = {
  neutral: "bg-zinc-600",
  cyan: "bg-cyan-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  red: "bg-red-400",
  violet: "bg-violet-400",
  sky: "bg-sky-400",
};

/** A headline figure. The tone shows as a dot beside the label, never as a loud fill. */
export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
}) {
  return (
    <Card className="p-5">
      <p className={`${CAPTION_CLASS} flex items-center gap-2 mb-3`}>
        <span aria-hidden className={`size-1.5 rounded-full ${STAT_TONE[tone]}`} />
        {label}
      </p>
      <p className="text-2xl font-semibold text-white tabular-nums tracking-tight">{value}</p>
      {sub && <p className="text-xs text-zinc-500 mt-1.5">{sub}</p>}
    </Card>
  );
}

/** A tier change, e.g. pro → free. */
export function TierChange({ from, to }: { from: string; to: string }) {
  return (
    <span className="flex items-center gap-2">
      <TierBadge tier={from} />
      <span className="text-zinc-600" aria-label="to">→</span>
      <TierBadge tier={to} />
    </span>
  );
}

/** What a server page shows when the admin API did not answer. */
export function ServerUnreachable({ detail }: { detail: string }) {
  return (
    <Page>
      <Notice tone="error" title="Could not reach the Voltius server">
        <span className="font-mono text-xs">{detail}</span>
      </Notice>
    </Page>
  );
}

/**
 * What a page shows when adminGet did not return data: an info note when the
 * server predates the endpoint (404), an error otherwise.
 */
export function FetchProblem({
  result,
  what,
  missing,
}: {
  result: { missing: true } | { error: string };
  /** Subject for the error title, e.g. "Teams". */
  what: string;
  /** Text for a 404. */
  missing: string;
}) {
  return "missing" in result ? (
    <Notice tone="info">{missing}</Notice>
  ) : (
    <Notice tone="error" title={`${what} could not be loaded`}>
      <span className="font-mono text-xs">{result.error}</span>
    </Notice>
  );
}
