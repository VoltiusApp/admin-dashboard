"use client";

import { useTransition } from "react";
import { TwoFactorClear } from "@/app/components/TwoFactorClear";
import { Badge } from "@/app/components/ui";
import { clearTwoFactorAction } from "./actions";

export function TwoFactorSection({ userId, enabled }: { userId: string; enabled: boolean }) {
  const [pending, startTransition] = useTransition();
  if (!enabled) {
    return (
      <div className="text-sm">
        <Badge>off</Badge>
        <p className="text-zinc-500 text-xs mt-2">
          The master password alone signs this account in.
        </p>
      </div>
    );
  }
  return (
    <TwoFactorClear
      pending={pending}
      onClear={() => startTransition(() => clearTwoFactorAction(userId))}
    />
  );
}
