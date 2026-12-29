// Formatting shared by every page. Before this file each page carried its own
// copy of relTime/fmt/formatBytes, and the copies had drifted apart.

const DAY_MS = 86_400_000;

/**
 * Days until the server purges a soft-deleted account, unless its
 * USER_PURGE_GRACE_DAYS says otherwise. No endpoint reports that setting, so
 * texts built on this call it the default.
 */
export const DEFAULT_GRACE_DAYS = 30;

/** Shown after a soft delete. */
export const DELETED_NOTE = `Purged after ${DEFAULT_GRACE_DAYS} days by default. Restore from the panel.`;

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
}

/** "3/14" for chart axes. */
export function shortDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes.toFixed(0)} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export function formatMoney(cents: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** "5m", "3h", "2d" — or "5m ago" with `ago`. Falls back to a date after 30 days. */
export function relTime(iso: string, { ago = false, now = Date.now() } = {}): string {
  const m = Math.floor((now - new Date(iso).getTime()) / 60_000);
  const suffix = ago ? " ago" : "";
  if (m < 1) return "now";
  if (m < 60) return `${m}m${suffix}`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h${suffix}`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d${suffix}`;
  return new Date(iso).toLocaleDateString();
}

function ageText(days: number): string {
  if (days <= 0) return "today";
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

/** Coarse age of an instant: "today", "12d", "4mo", "2y". */
export function relAge(iso: string): string {
  return ageText(Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));
}

/**
 * `last_seen_on` is a calendar date (YYYY-MM-DD), not an instant — parsing it
 * with `new Date()` yields UTC midnight, which would then be measured against
 * local now and reported as a day older west of UTC. Compare whole days
 * instead. Returns null for a never-seen account: absent data, not "0 days ago".
 */
export function relDay(day: string | null): { text: string; days: number } | null {
  if (!day) return null;
  const [y, m, d] = day.split("-").map(Number);
  const now = new Date();
  const days = Math.round(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) /
      DAY_MS
  );
  return { text: ageText(Math.max(0, days)), days: Math.max(0, days) };
}

/** Where a trial stands: null without one, `urgent` from three days out. */
export function trialStatus(
  endsAt: string | null | undefined
): { days: number; expired: boolean; urgent: boolean } | null {
  if (!endsAt) return null;
  const days = Math.ceil((new Date(endsAt).getTime() - Date.now()) / DAY_MS);
  return { days, expired: days <= 0, urgent: days <= 3 };
}

/** Time left before a soft-deleted account is purged, going by the default. */
export function graceRemaining(deletedAt: string): { text: string; expired: boolean } {
  const ms = new Date(deletedAt).getTime() + DEFAULT_GRACE_DAYS * DAY_MS - Date.now();
  if (ms <= 0) return { text: `default of ${DEFAULT_GRACE_DAYS} days is over, purge may be due`, expired: true };
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3_600_000);
  return {
    text: `${days > 0 ? `${days}d ` : ""}${hours}h until purge (${DEFAULT_GRACE_DAYS}-day default)`,
    expired: false,
  };
}

/**
 * A YYYY-MM-DD from a date input as an RFC 3339 instant: the start of that UTC
 * day, or of the next one with `nextDay` (for an inclusive "to" day). The
 * server's DateTime<Utc> query parameters reject a bare date. Returns undefined
 * for anything that is not a real calendar date (2026-13-01, 2026-02-31).
 */
export function utcDayBound(day: string | undefined, nextDay = false): string | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day) return undefined;
  if (nextDay) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}
