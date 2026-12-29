"use client";

import { useActionState } from "react";
import { buttonClass } from "@/app/components/ui";
import { deriveHandlesAction, type DeriveResult } from "../users/[id]/actions";

export function ApplyButton({ changes }: { changes: number }) {
  const [state, action, pending] = useActionState<DeriveResult, FormData>(deriveHandlesAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Rename ${changes} account${changes === 1 ? "" : "s"}? Old handles are retired for good.`)) {
          e.preventDefault();
        }
      }}
      className="flex flex-col items-end gap-2"
    >
      <button
        type="submit"
        disabled={changes === 0 || pending}
        className={buttonClass("primary")}
      >
        {pending ? "Applying…" : `Apply ${changes} change${changes === 1 ? "" : "s"}`}
      </button>
      {state && "error" in state && <p className="text-xs text-red-300">{state.error}</p>}
      {state && "applied" in state && (
        <p className="text-xs text-emerald-300">
          Renamed {state.applied} account{state.applied === 1 ? "" : "s"}.
        </p>
      )}
    </form>
  );
}
