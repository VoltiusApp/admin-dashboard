"use client";

import { ConfirmButton } from "./ConfirmButton";
import { Badge } from "./ui";

/**
 * Two-factor status with a two-click reset. Used by the users side panel and
 * the full user page, which wire `onClear` to a mutation and a server action.
 */
export function TwoFactorClear({
  pending,
  onClear,
}: {
  pending: boolean;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="text-sm text-zinc-200 min-w-0">
        <Badge tone="emerald">on</Badge>
        <p className="text-zinc-500 text-xs mt-2">
          Clear only for someone who lost both the authenticator and the
          recovery codes, after checking who is asking. Clearing also signs
          them out everywhere.
        </p>
      </div>
      {/* Two clicks: this hands the account back to whoever knows the master password. */}
      <ConfirmButton pending={pending} onConfirm={onClear} confirmLabel="Confirm clear" pendingLabel="Clearing…">
        Clear
      </ConfirmButton>
    </div>
  );
}
