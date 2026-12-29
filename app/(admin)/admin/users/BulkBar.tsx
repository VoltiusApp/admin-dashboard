"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { adminApi, type UserListRow } from "@/app/lib/admin-client";
import { runBulk } from "@/app/lib/bulk";
import { buttonClass, cx, INPUT_CLASS } from "@/app/components/ui";

const FIELD_CLASS = cx(INPUT_CLASS, "w-auto py-1.5 text-xs");

type Action =
  | { kind: "tier"; tier: string }
  | { kind: "trial"; days: number }
  | { kind: "unban" }
  | { kind: "ban" };

/** Option values of the action picker, parsed back into an Action. */
const ACTIONS: { value: string; label: string; action: Action }[] = [
  ...["free", "pro", "teams", "business"].map((tier) => ({
    value: `tier:${tier}`,
    label: `Set tier to ${tier}`,
    action: { kind: "tier", tier } as Action,
  })),
  ...[7, 14, 30].map((days) => ({
    value: `trial:${days}`,
    label: `Extend trials by ${days} days`,
    action: { kind: "trial", days } as Action,
  })),
  { value: "unban", label: "Unban", action: { kind: "unban" } },
  { value: "ban", label: "Ban…", action: { kind: "ban" } },
];

/**
 * Which selected users an action applies to, and why the others are skipped.
 * Mirrors what the single-user panel allows: trials are only extended while one
 * exists (the server would otherwise start a new one, which can expire a
 * comped plan), and staff accounts are never banned in bulk.
 */
function plan(action: Action, rows: UserListRow[]): { targets: UserListRow[]; skipped: string | null } {
  const keep = (pred: (r: UserListRow) => boolean, why: string) => {
    const targets = rows.filter(pred);
    const n = rows.length - targets.length;
    return { targets, skipped: n > 0 ? `${n} ${why}` : null };
  };
  switch (action.kind) {
    case "tier":
      return keep((r) => r.subscription_tier !== action.tier, `already ${action.tier}`);
    case "trial":
      return keep((r) => r.trial_ends_at !== null, "without a trial");
    case "unban":
      return keep((r) => r.is_banned, "not banned");
    case "ban":
      return keep((r) => !r.is_banned && !r.is_admin, "staff accounts or already banned");
  }
}

function call(action: Action, id: string, reason: string): Promise<unknown> {
  switch (action.kind) {
    case "tier":
      return adminApi.users.patch(id, { tier: action.tier });
    case "trial":
      return adminApi.users.extendTrial(id, action.days);
    case "unban":
      return adminApi.users.unban(id);
    case "ban":
      return adminApi.users.ban(id, reason);
  }
}

/**
 * Applies one action to the selected users. Each user gets their own server
 * call, so the audit log keeps one entry per account and one failure doesn't
 * stop the rest. Applying takes two clicks; nothing runs from a keypress.
 */
export function BulkBar({
  rows,
  busy,
  onBusyChange,
  onClear,
  onFailed,
}: {
  rows: UserListRow[];
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onClear: () => void;
  /** Keeps only the users whose call failed selected, so they can be retried. */
  onFailed: (ids: string[]) => void;
}) {
  const qc = useQueryClient();
  const [choice, setChoice] = useState("");
  const [reason, setReason] = useState("");
  // The confirm step is tied to the exact users it was armed for: a changed
  // selection or a refetch that changes the targets needs a new first click.
  const [armedFor, setArmedFor] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [runTotal, setRunTotal] = useState(0);

  const action = ACTIONS.find((a) => a.value === choice)?.action ?? null;
  const { targets, skipped } = action ? plan(action, rows) : { targets: [], skipped: null };
  const needsReason = action?.kind === "ban";
  const ready = action !== null && targets.length > 0 && (!needsReason || reason.trim() !== "");
  const count = (n: number) => `${n} user${n === 1 ? "" : "s"}`;
  const label = ACTIONS.find((a) => a.value === choice)?.label.replace("…", "") ?? "";
  const targetKey = `${choice}|${targets.map((r) => r.id).join(",")}`;
  const armed = armedFor === targetKey;

  async function apply() {
    if (!action || !ready) return;
    const ids = targets.map((r) => r.id);
    onBusyChange(true);
    setRunTotal(ids.length);
    setProgress(0);
    const result = await runBulk(ids, (id) => call(action, id, reason.trim()), { onProgress: setProgress });
    onBusyChange(false);
    setArmedFor(null);
    const touched = new Set(ids);
    qc.invalidateQueries({ queryKey: ["users"] });
    qc.invalidateQueries({
      predicate: (q) => q.queryKey[0] === "user" && typeof q.queryKey[1] === "string" && touched.has(q.queryKey[1]),
    });
    if (result.failed.length === 0) {
      toast.success(`${label}: ${count(ids.length)}`, skipped ? { description: `Skipped ${skipped}.` } : undefined);
      setChoice("");
      setReason("");
      onClear();
    } else {
      toast.error(`${label}: ${result.failed.length} of ${ids.length} failed`, {
        description: `They stay selected. First error: ${result.failed[0].error}`,
      });
      onFailed(result.failed.map((f) => f.id));
    }
  }

  return (
    <div className="px-5 py-3 border-b border-line bg-cyan-500/[0.06] flex flex-wrap items-center gap-2 text-xs">
      <span aria-live="polite" className="text-cyan-300 font-semibold mr-1 tabular-nums">
        {busy ? `Working… ${progress}/${runTotal}` : `${count(rows.length)} selected`}
      </span>

      <select
        aria-label="Action for the selected users"
        value={choice}
        disabled={busy}
        onChange={(e) => setChoice(e.target.value)}
        className={FIELD_CLASS}
      >
        <option value="">Choose an action…</option>
        {ACTIONS.map((a) => (
          <option key={a.value} value={a.value}>
            {a.label}
          </option>
        ))}
      </select>

      {needsReason && (
        <input
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setArmedFor(null);
          }}
          // Enter must not arm or apply: the two steps are clicks only.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="Ban reason"
          aria-label="Ban reason for the selected users"
          disabled={busy}
          className={cx(INPUT_CLASS, "w-44 py-1.5 text-xs")}
        />
      )}

      {action && (
        <button
          type="button"
          disabled={busy || !ready}
          onClick={() => (armed ? void apply() : setArmedFor(targetKey))}
          className={buttonClass(action.kind === "ban" || armed ? "danger" : "secondary", "sm")}
        >
          {armed ? `Confirm for ${count(targets.length)}` : `Apply to ${count(targets.length)}`}
        </button>
      )}

      {action && skipped && <span className="text-zinc-500">Skips {skipped}.</span>}

      <button
        type="button"
        onClick={onClear}
        disabled={busy}
        aria-label="Clear the selection"
        className={buttonClass("ghost", "sm", "ml-auto")}
      >
        <X className="size-3.5" aria-hidden />
        Clear
      </button>
    </div>
  );
}
