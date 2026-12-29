import { adminFetch } from "@/app/lib/admin-api";
import { utcDayBound } from "@/app/lib/format";

export interface ChurnEvent {
  id: string;
  user_id: string;
  from_tier: string;
  to_tier: string;
  reason: string | null;
  created_at: string;
}

const DAY_MS = 86_400_000;
/** Longest range the page shows; past it the chart and table get unwieldy. */
export const MAX_DAYS = 366;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The page's date range: whole UTC days, the last 30 by default, "to" included.
 * A backwards range is swapped and a range longer than MAX_DAYS is cut to the
 * newest MAX_DAYS, so a mistyped year can't build hundreds of thousands of bars.
 */
export function churnRange(sp: { from?: string; to?: string }): { from: string; to: string; note: string | null } {
  let to = utcDayBound(sp.to) ? sp.to! : isoDay(Date.now());
  let from = utcDayBound(sp.from) ? sp.from! : isoDay(Date.parse(`${to}T00:00:00Z`) - 30 * DAY_MS);
  let note: string | null = null;
  if (from > to) {
    [from, to] = [to, from];
    note = "The dates were the wrong way round and have been swapped.";
  }
  const earliest = isoDay(Date.parse(`${to}T00:00:00Z`) - (MAX_DAYS - 1) * DAY_MS);
  if (from < earliest) {
    from = earliest;
    note = `Ranges are limited to ${MAX_DAYS} days; showing the last ${MAX_DAYS} up to ${to}.`;
  }
  return { from, to, note };
}

/** Churn events in the range, or null when the server did not answer. */
export async function loadChurn(range: { from: string; to: string }): Promise<ChurnEvent[] | null> {
  // The server compares `created_at <= to`, so stop just before the next day starts.
  const end = new Date(Date.parse(utcDayBound(range.to, true)!) - 1).toISOString();
  const qs = new URLSearchParams({ from: utcDayBound(range.from)!, to: end });
  try {
    const res = await adminFetch(`/v1/admin/churn?${qs}`);
    return res.ok ? ((await res.json()) as ChurnEvent[]) : null;
  } catch {
    return null;
  }
}
