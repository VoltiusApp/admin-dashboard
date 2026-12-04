"use client";

import { useTransition } from "react";
import { ConfirmButton } from "@/app/components/ConfirmButton";
import { endTerminalSessionAction } from "./actions";

export function EndSessionButton({ sessionId, label }: { sessionId: string; label: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <ConfirmButton
      pending={pending}
      onConfirm={() => startTransition(() => endTerminalSessionAction(sessionId))}
      confirmLabel="Confirm end"
      pendingLabel="Ending…"
      aria-label={`End the session ${label}`}
    >
      End
    </ConfirmButton>
  );
}
