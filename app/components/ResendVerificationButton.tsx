"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { resendVerificationAction, type ResendResult } from "@/app/lib/resend-verification";
import { buttonClass } from "./ui";

/** "Resend verification mail" with the outcome shown next to it. */
export function ResendVerificationButton({ userId, email }: { userId: string; email: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ResendResult | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        aria-label={`Resend the verification mail to ${email}`}
        onClick={() =>
          startTransition(async () => {
            setResult(await resendVerificationAction(userId));
          })
        }
        className={buttonClass("secondary", "sm")}
      >
        <Send className="size-3.5" aria-hidden />
        {pending ? "Sending…" : "Resend verification"}
      </button>
      {/* Always rendered, so screen readers announce the text when it appears. */}
      <span role="status" className={`text-xs ${result?.ok ? "text-emerald-300" : "text-red-300"}`}>
        {result?.message}
      </span>
    </span>
  );
}
