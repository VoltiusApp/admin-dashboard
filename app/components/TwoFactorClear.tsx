"use client";

import { useState } from "react";
import { Badge, buttonClass } from "./ui";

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
  // Two clicks: this hands the account back to whoever knows the master password.
  const [armed, setArmed] = useState(false);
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
      <button
        type="button"
        disabled={pending}
        onClick={() => (armed ? onClear() : setArmed(true))}
        onBlur={() => setArmed(false)}
        className={buttonClass("danger", "sm", "shrink-0 self-start")}
      >
        {pending ? "Clearing…" : armed ? "Confirm clear" : "Clear"}
      </button>
    </div>
  );
}
